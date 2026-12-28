"""content/study/notes/*.html (노션 강의 요약) + quiz/lessons.json → 준비 공간의 '공부' 자료 (잠긴 상자로만 나감)

준비 공간 = 예전 '강의 노트' 앱과 '면접 준비' 앱을 합친 한 화면. 화면은 interview.py 가 templates/interview.html.j2 로
그리고, 여기서는 노트 페이지·검색 색인·문제 자료(APP)를 만들어 넘깁니다.

- 원본: 로컬의 content/study/notes/ (커밋 금지) 또는 잠긴 content/study_sealed/notes.sealed.json (배포 빌드에서 PRIVATE_KEY 로 풂)
- 출력: 노트·화면·검색 색인을 하나씩 잠근 상자 docs/prep/box/*.json 과 목록 edition.json. 네오(비공개 저장소의 열쇠)만 열 수 있음.
  비밀값(PRIVATE_KEY)이 없는 빌드(로컬 등)는 상자를 만들지 않아 평문이 docs/ 에 남지 않음.
- 사람이 여는 암호 페이지는 없음. 네오의 준비 탭이 상자를 비공개 저장소로 옮겨서 보여 줌 (docs/neo/practice.js, prep-store.js)
- docs/study/ 에는 공개해도 되는 실습 도구(lab)와 글꼴만 남음. 예전 주소는 네오로 보냄

- 각 노트에 학습 공간 내비게이션(목록·이전·다음)을 끼움
- 제목·날짜·목차·요약·문제를 뽑아 APP 으로 넘김 → 준비 공간의 '공부' 메뉴 (문제·키워드 카드·약점·모의고사)
"""
import base64, hashlib, hmac, html, io, json, os, re, shutil, tempfile, zipfile
from pathlib import Path

import wrapfix

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "content" / "study" / "notes"
SEALED = ROOT / "content" / "study_sealed" / "notes.sealed.json"
OUT = ROOT / "docs" / "study"          # 공개 도구와 글꼴
BOX = ROOT / "docs" / "prep" / "box"   # 잠긴 상자
NEO_KEY = ROOT / "keys" / "neo_prep_pub.pem"

TRACKS = [   # 파일 이름으로 분류 — 새 강의 노트가 들어와도 규칙에 맞으면 자동으로 해당 트랙에
    ("web", "WEB", "HTML·CSS·Bootstrap·반응형", lambda n: n[:3] in ("01_", "02_", "03_")),
    ("js", "JavaScript", "기본 문법·DOM·이벤트·AJAX", lambda n: "_JS_" in n or "_JavaScript_" in n),
    ("algo", "SW 알고리즘", "자료구조·탐색·DP·그래프", lambda n: n.startswith("SW")),
    ("django", "Django", "MTV·ORM·Form·인증·DRF", lambda n: "_Django_" in n),
    ("db", "DB · SQL", "SQL·관계(1:N, M:N)·N+1", lambda n: "_DB_" in n),
    ("ai", "AI", "데이터 분석·ML·NLP·LLM·비전·에이전트", lambda n: n.startswith("AI")),
    ("vue", "Vue", "SPA·선언적 렌더링·반응형·컴포넌트", lambda n: "_Vue_" in n),
    ("etc", "기타", "분류 규칙에 없는 노트", lambda n: True),
]
SKIP_SECTIONS = ("핵심 키워드", "확인 문제", "참고 내용", "실습 문제")


def clean(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def parse(path):
    s = path.read_text(encoding="utf-8")
    title = clean(re.search(r"<title>(.*?)</title>", s, re.S).group(1))
    m = re.search(r"\((\d{2})(\d{2})\)\s*$", title)
    date = f"2026.{m.group(1)}.{m.group(2)}" if m else ""
    title_clean = re.sub(r"\s*\(\d{4}\)\s*$", "", title)
    num, _, name = title_clean.partition(".") if re.match(r"^(AI |SW )?\d+\.", title_clean) else ("", "", title_clean)
    sections = [re.sub(r"^\d+\.\s*", "", clean(x)) for x in re.findall(r"<h2[^>]*>(.*?)</h2>", s, re.S)]
    sections = [x for x in sections if x and not x.startswith(SKIP_SECTIONS)]
    body = re.sub(r"<style.*?</style>", "", s, flags=re.S)
    i = body.find("한눈에")
    summary = ""
    if i >= 0:
        summary = clean(body[i:i + 3000])
        summary = re.sub(r"^한눈에 보기\s*", "", summary)
        summary = summary[:150].rsplit(" ", 1)[0] + "…" if len(summary) > 150 else summary
    track = next(t for t in TRACKS if t[3](path.stem))
    name = name.strip() or title_clean
    slug = re.sub(r"^(ai|sw)?\d+_", "", path.stem.lower())          # 앞 번호 없는 파일 이름
    return {"file": path.name, "slug": slug, "title": name, "num": num.strip(),
            "name": name, "date": date, "sections": sections[:8],
            "summary": summary, "track": track[0], "raw": s}


NAV_CSS = """<style>.st-nav{position:sticky;top:0;z-index:999;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;
padding:10px 18px;background:rgba(13,13,15,.92);backdrop-filter:blur(8px);font:600 13px/1.4 "Noto Sans KR",system-ui,sans-serif}
.st-nav a{color:#5eead4;text-decoration:none}.st-nav a:hover{text-decoration:underline}.st-nav .st-t{color:#a1a1aa;margin-right:auto;font-weight:500}
@media print{.st-nav{display:none}}@media (max-width:600px){.st-nav .st-t{display:none}.st-nav a:first-child{margin-right:auto}}</style>"""


# 잠금 페이지가 document.write 로 그린 뒤에는 브라우저가 #절 로 스크롤하지 않음 → 직접 이동하고 잠깐 강조
HASH_JS = """<style>h2[id]{scroll-margin-top:64px}.st-hit{outline:3px solid #f59e0b;outline-offset:6px;border-radius:4px;transition:outline-color 1.6s}</style>
<script>(function(){function go(){var h=decodeURIComponent(location.hash.slice(1));if(!h)return;var el=document.getElementById(h);if(!el)return;
el.scrollIntoView({block:'start'});el.classList.add('st-hit');setTimeout(function(){el.style.outlineColor='transparent'},1800)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(go,30)});else setTimeout(go,30);
window.addEventListener('hashchange',go)})();</script>"""


# 노트마다 똑같이 박혀 있던 KaTeX 수식 폰트(노트 1편당 약 340KB, 52편 합계 약 18MB)를 공용 파일 하나로 빼서
# 브라우저가 한 번만 받고 캐시하게 함. 폰트는 공개 오픈소스(KaTeX, MIT)라 암호 없이 docs/study/fonts/ 에 둠
FONT_RE = re.compile(r"url\((['\"]?)data:font/(woff2|woff|ttf);base64,([A-Za-z0-9+/=]+)\1\)")


def slim(raw, fontdir):
    import hashlib

    def rep(m):
        b = base64.b64decode(m.group(3))
        name = f"{hashlib.sha1(b).hexdigest()[:12]}.{m.group(2)}"
        f = fontdir / name
        if not f.exists():
            fontdir.mkdir(parents=True, exist_ok=True)
            f.write_bytes(b)
        return f"url('../fonts/{name}')"
    return FONT_RE.sub(rep, raw)


NUM_PREFIX = re.compile(r"(<(?:title|h1)[^>]*>)\s*(?:(?:AI|SW)\s*)?\d+\.\s*")


EASY_VIEWER = ROOT / "templates" / "prep" / "easy_viewer.html"


NOTE_WRAP_CSS = "<style>td,th,td p,td li,th p,th li{overflow-wrap:break-word}h1,h2,h3,h4{word-break:keep-all}</style>"


def inject(note, prev, nxt):
    links = ['<a href="../index.html#/notes">← 준비 공간</a>', f'<span class="st-t">{html.escape(note["title"])}</span>']
    if note.get("easy"):                                             # 쉬운 설명 카드 (같은 화면 위에 열림, 원래 노트는 그대로)
        links.append('<a class="ez-open" href="#easy">쉬운 설명 ▶</a>')
    if prev:
        links.append(f'<a href="{prev["slug"]}.html">‹ 이전</a>')
    if nxt:
        links.append(f'<a href="{nxt["slug"]}.html">다음 ›</a>')
    if note.get("nq"):
        links.append(f'<a href="../index.html#/quiz/{note["slug"]}">문제 {note["nq"]}개 풀기</a>')
    if note.get("track") == "algo":
        example = "selection" if note["slug"] == "list1" else "fly"
        links.append('<a href="../index.html#/algo">알고리즘 기록·코드 실행</a>')
    links.append('<a href="../../index.html">포트폴리오</a>')
    bar = NAV_CSS + HASH_JS + '<nav class="st-nav">' + "".join(links) + "</nav>"
    if note.get("track") == "algo":
        bar += '<script defer src="../lab/note-bridge.js"></script>'
    # 코드 블록 실행기: HTML·CSS·JS·Vue 미리보기, SQL(sql.js), Python(Pyodide) — 잠금을 푼 노트 안에서만 동작
    bar += f'<script defer src="../lab/note-runner.js" data-track="{html.escape(note.get("track") or "")}"></script>'
    if note.get("easy"):
        data = json.dumps(dict(note["easy"], slug=note["slug"]), ensure_ascii=False).replace("</", "<\\/")
        bar += f'<script type="application/json" id="easy-data">{data}</script>' + EASY_VIEWER.read_text(encoding="utf-8")
    # Stable paragraph targets stay inside the encrypted note, not a public extract.
    anchor_index = [0]
    def anchor(m):
        title = re.sub(r"^\d+\.\s*", "", clean(m.group(2)))
        if not title or title.startswith(SKIP_SECTIONS):
            return m.group(0)
        i = anchor_index[0]
        anchor_index[0] += 1
        return f'<span id="learn-section-{i}" style="scroll-margin-top:80px"></span>' + m.group(0)
    note = dict(note, raw=re.sub(r"(<h2\b[^>]*>)(.*?)(</h2>)", anchor, note["raw"], flags=re.S))
    raw = NUM_PREFIX.sub(r"\1", note["raw"])                         # <title>·<h1> 앞 번호 제거
    # 한국어 줄바꿈: 단어 중간 끊김·줄 첫머리 구분 기호 방지 (표 칸은 단어 단위로만 접고, 쉬운 설명 카드는 그려진 뒤 적용)
    raw = wrapfix.polish_html(raw).replace("</head>", NOTE_WRAP_CSS + "</head>", 1)
    bar += wrapfix.WRAP_JS
    return re.sub(r"(<body[^>]*>)", r"\1" + bar.replace("\\", "\\\\"), raw, count=1)


def _source():
    """평문 원본 폴더 — 로컬 원본이 있으면 그대로, 없으면 잠긴 묶음들을 PRIVATE_KEY 로 풀어 임시 폴더에

    notes.sealed.json(전체) 다음 notes-*.sealed.json(추가분)을 이름 순서대로 풀어 덮어씀 → 정기 작업이
    개인키 없이 새 노트만 추가 묶음으로 잠가 올려도 배포 빌드에서 합쳐짐
    """
    if SRC.exists() and any(SRC.glob("*.html")):
        return SRC
    pem = os.environ.get("PRIVATE_KEY")
    if not (pem and SEALED.exists()):
        return None
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    priv = serialization.load_pem_private_key(pem.encode(), password=None)
    tmp = Path(tempfile.mkdtemp(prefix="study-"))
    for f in [SEALED] + sorted(SEALED.parent.glob("notes-*.sealed.json")):
        r = json.loads(f.read_text(encoding="utf-8"))
        key = priv.decrypt(base64.b64decode(r["key"]), padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None))
        raw = AESGCM(key).decrypt(base64.b64decode(r["nonce"]), base64.b64decode(r["ct"]), None)
        zipfile.ZipFile(io.BytesIO(raw)).extractall(tmp)
    return tmp


class Locker:
    """준비 공간의 모든 파일을 한 열쇠로 잠금. 열쇠는 배포 비밀값에서 만들고, 네오만 풀 수 있게 다시 잠가 목록에 넣음(암호 없음)"""
    def __init__(self, secret):
        self.secret = secret
        self.key = hmac.new(secret.encode(), b"neo-prep-v1", "sha256").digest() if secret else None

    def seal(self, text):
        """공개 폴더에 두는 잠긴 상자. mark 는 내용이 바뀌었는지만 알려 주며, 열쇠 없이는 만들 수도 맞혀 볼 수도 없음"""
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        import gzip   # 암호문은 압축이 안 되므로 암호화 전에 줄임
        raw, iv = gzip.compress(text.encode(), 9, mtime=0), os.urandom(12)
        e = lambda b: base64.b64encode(b).decode()
        return {"mark": hmac.new(self.key, raw, "sha256").hexdigest()[:32], "iv": e(iv), "gz": 1, "ct": e(AESGCM(self.key).encrypt(iv, raw, None))}

    def wrap(self):
        """이 열쇠를 네오의 공개키로 잠금. 짝이 되는 개인키는 네오의 비공개 저장소에만 있음"""
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric import padding
        pub = serialization.load_pem_public_key(NEO_KEY.read_bytes())
        sha = hashes.SHA256()
        return base64.b64encode(pub.encrypt(self.key, padding.OAEP(mgf=padding.MGF1(sha), algorithm=sha, label=None))).decode()


def put(rel, text):
    """준비 공간 파일 하나를 잠가서 둠. 비밀값이 없는 빌드는 아무것도 남기지 않음"""
    if not LOCKER.secret:
        return
    box = LOCKER.seal(text)
    f = BOX / (rel + ".json")
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(box), encoding="utf-8")
    MARKS[rel] = box["mark"]


def edition(release):
    """네오가 옮겨 갈 파일의 목록: 이름, 바뀜 표시, 네오만 풀 수 있는 열쇠. 내용은 없음"""
    if LOCKER.secret:
        BOX.mkdir(parents=True, exist_ok=True)
        (BOX / "edition.json").write_text(json.dumps(dict(release, wrap=LOCKER.wrap(), files=MARKS)), encoding="utf-8")


LOCKER = Locker(None)
MARKS = {}      # 이번 빌드에서 잠근 파일: 이름 -> 바뀜 표시
APP = None      # 준비 공간의 공부 자료 (interview.py 가 화면에 넣음)


def build(env, data):
    global LOCKER, APP
    LOCKER = Locker(os.environ.get("PRIVATE_KEY"))
    MARKS.clear()
    shutil.rmtree(BOX, ignore_errors=True)
    src = _source()
    if not src:
        return []
    lab = OUT / "lab"
    lab.mkdir(parents=True, exist_ok=True)
    for asset in (ROOT / "content" / "study_lab").iterdir():
        if asset.is_file():
            shutil.copy2(asset, lab / asset.name)
    lab_html = env.get_template("study_lab.html.j2").render()
    for asset_name in ("app.js", "style.css", "text-files.js", "visualizers.js"):
        asset_path = ROOT / "content" / "study_lab" / asset_name
        if asset_path.exists():
            version = hashlib.sha256(asset_path.read_bytes()).hexdigest()[:12]
            lab_html = lab_html.replace(f'"{asset_name}"', f'"{asset_name}?v={version}"')
    put("lab/index.html", lab_html)
    notes = [parse(p) for p in sorted(src.glob("*.html"))]
    easy_dir = src / "easy" if (src / "easy").is_dir() else ROOT / "content" / "study" / "easy"
    for n in notes:
        n["raw"] = slim(n["raw"], OUT / "fonts")
        f = easy_dir / (Path(n["file"]).stem + ".json")
        if f.exists():
            n["easy"] = json.loads(f.read_text(encoding="utf-8"))
    import study_quiz
    quiz_file = src / "quiz" / "lessons.json"
    if not quiz_file.exists():
        quiz_file = ROOT / "content" / "study" / "quiz" / "lessons.json"
    units = study_quiz.build(notes, quiz_file)
    index = study_quiz.enrich(notes, units)
    gloss = study_quiz.glossary(notes, quiz_file)
    for n in notes:
        n["nq"] = len(units[n["slug"]]["questions"])
        if n.get("easy"):   # 쉬운 설명에 '먼저 알아야 할 용어' 카드와 카드별 용어 풀이를 붙임
            u = units[n["slug"]]
            pre = [p for p in u.get("prereq", []) if any(g["term"] == p for g in gloss)]
            mine = sorted([g for g in gloss if n["slug"] in g["notes"] or g["term"] in pre],
                          key=lambda g: len(g["notes"]))   # 드문(이 노트에 특화된) 용어부터 → 카드 아래 용어 풀이 3개에 먼저 뽑힘
            n["easy"] = dict(n["easy"], prereq=pre, intro=u.get("intro", ""),
                             terms=[{"t": g["term"], "aka": g["aka"], "p": g["plain"]} for g in mine])
    order = {t[0]: i for i, t in enumerate(TRACKS)}
    notes.sort(key=lambda n: (order[n["track"]], n["date"] or "9", n["file"]))   # 수강 날짜 순
    for i, n in enumerate(notes):
        same = [x for x in notes if x["track"] == n["track"]]
        j = same.index(n)
        prev = same[j - 1] if j > 0 else None
        nxt = same[j + 1] if j + 1 < len(same) else None
        put(f"notes/{n['slug']}.html", inject(n, prev, nxt))
    app = {"tracks": [{"id": t[0], "name": t[1], "desc": t[2]} for t in TRACKS],
           "notes": [dict({k: n[k] for k in ("slug", "title", "num", "date", "sections", "summary", "track", "nq")}, easy=len(n["easy"]["cards"]) if n.get("easy") else 0) for n in notes],
           "pitch": (data.get("pitch") or {}), "units": units, "glossary": gloss}
    put("search.enc.json", json.dumps(index, ensure_ascii=False, separators=(",", ":")))
    APP = app        # 화면(index.html)은 interview.build 가 공부·면접을 합쳐 만듦
    return notes


