"""포트폴리오를 3D 관제실로 보여 주는 docs/room.html (첫 화면에서 팝업으로 열림), 그 안에서 여는 지구본 docs/globe/

build.py 가 부릅니다. 글과 수치는 새로 쓰지 않고 data/*.yaml 에서 뽑아 docs/control/content.json · docs/globe/content.json 으로 냅니다.
첫 화면은 한 장으로 보는 docs/index.html 이고, 예전 주소 docs/control/ 는 첫 화면에서 관제실 팝업을 열고 docs/onepage.html 은 첫 화면으로 넘깁니다.
첫 화면의 관제실 창 그림 control/card.webp 는 빌드할 때 still.webp 로 다시 만듭니다.
3D를 못 그리는 기기에는 still·still_dim.webp 를 대신 보여 줍니다.
그림(day·glow·aux·still·scr/*.webp)은 미리 만들어 둔 파일이라, 벽 화면 속 그래프는 yaml 을 고쳐도 바뀌지 않습니다.
가운데 '동아시아 지진' 벽만 배포할 때마다 scripts/quake_wall.py 가 새 자료로 다시 그립니다.
"""
import json
from pathlib import Path
from types import SimpleNamespace

import yaml

ROOT = Path(__file__).resolve().parent.parent
DATA, DOCS = ROOT / "data", ROOT / "docs"


def moved(title, home, plain="", start=""):
    """옮긴 주소에 두는 작은 페이지. 물음표·# 뒤를 그대로 달고 home 으로 넘김. start: # 이 없을 때 붙일 것, plain: 자바스크립트가 없을 때 갈 곳"""
    return f"""<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{title}</title><meta name="robots" content="noindex">
<link rel="canonical" href="https://0ju12.github.io/{plain}"><script>location.replace('{home}'+location.search+(location.hash||'{start}'))</script><noscript><meta http-equiv="refresh" content="0; url={home}{plain}"></noscript></head>
<body><p><a href="{home}{plain or 'index.html'}">{title} 열기</a></p></body></html>
"""


def card(room):
    """첫 화면의 관제실 창 그림: 관제실 정지 그림에 네오의 빛을 얹어 줄임. Pillow 가 없으면 저장해 둔 그림을 그대로 씀"""
    try:
        from PIL import Image, ImageChops
    except ImportError:
        return
    x, y, r = json.loads((DATA / "control_scene.json").read_text(encoding="utf-8"))["quads"]["neo"]
    im = Image.open(room / "still.webp").convert("RGB")
    w, h = im.size
    d = round(2 * r * w)
    neo, light = Image.open(room / "neo.webp").convert("RGB").resize((d, d), Image.LANCZOS), Image.new("RGB", im.size)
    light.paste(neo, (round(x * w) - d // 2, round(y * h) - d // 2))
    im = ImageChops.screen(im, light)
    im.crop((0, 30, w, 30 + w * 5 // 8)).resize((960, 600), Image.LANCZOS).save(room / "card.webp", "WEBP", quality=82, method=6)


def first(text):
    return text.split(". ")[0].rstrip(".") + "."


def source(top=""):
    """yaml 을 읽어 항목별로 꺼내 주는 도우미. top 은 이 내용을 쓰는 페이지에서 본 docs/ 의 상대 경로"""
    load = lambda n: yaml.safe_load((DATA / n).read_text(encoding="utf-8"))
    P, SH, MAP = load("portfolio.yaml"), {t["id"]: t for t in load("showcase.yaml")["themes"]}, load("career_map.yaml")
    MAP = {c["id"]: c for c in (MAP if isinstance(MAP, list) else next(v for v in MAP.values() if isinstance(v, list)))}
    acts = {a["id"]: a for a in P["activities"]}
    prj = {p["id"]: p for a in P["activities"] for p in a.get("projects") or []}

    def url(x):
        if x.get("project"):
            return f"{top}projects/{x['project']}.html"
        return x["url"] if x["url"].startswith("http") else top + x["url"]

    def project(i):
        p = prj[i]
        return dict(name=p["short"], text=f"{p['tagline']}. {p['key']}", url=f"{top}projects/{i}.html")

    def rows(items):
        return [dict(name=r["name"], text=r["text"], url=url(r)) for r in items]

    def theme(i):
        t = SH[i]
        # 네오는 SSAFY 프로젝트가 아니라 개인 프로젝트라서 'SSAFY' 화면에서는 빼고 자기 화면에 넣음
        return dict(lead=t["lead"], metrics=[dict(v=m["v"], k=m["k"]) for m in t["metrics"]], rows=rows(r for r in t["rows"] if r.get("project") != "neo"),
                    links=[dict(label=x["label"], url=url(x)) for x in t["links"]])

    def metric(i, part):
        return next(dict(v=m["v"], k=m["k"]) for m in SH[i]["metrics"] if part in m["v"])

    def place(i):   # 경력 지도의 장소 한 곳
        k = MAP[i]["ko"]
        return dict(name=k["name"], text=f"{k['when']} · {k['desc']}")

    def papers(ok=lambda year: True):
        return [dict(name=x["title"], text=f"{x['venue']} · {x['year']}", url=x["url"])
                for x in P["publications"] if x["kind"] == "논문" and ok(x["year"])]

    prof = P["profile"]

    def school(e):
        t = e["period"]
        return " ".join(x for x in [e["major"], e["degree"], "· " + (t["start"] + " – " if t["start"] else "~ ") + t["end"]] if x)

    body = P["pitch"]["body"]
    me = dict(id="me", nav="소개", when=prof["background"], place="여기까지 오는 동안", title="소개와 이력", line=first(body), lead=body, groups=[
        dict(h="학력 · 교육", items=[dict(name=e["school"], text=school(e)) for e in P["education"]]),
        dict(h="수상 · 자격", items=[dict(name=a["name"], text=f"{a['org']} · {a['date']}") for a in P["awards"] + P["certifications"]]),
        dict(h="일하는 방식", items=[dict(name=w.split(":", 1)[0], text=w.split(":", 1)[1].strip()) for w in P["workstyle"]]),
        dict(h="기술", items=[dict(name=s["category"], text=" · ".join(s["items"])) for s in P["skills"]]),
    ], links=[dict(label="이력서", url=top + "career.html"), dict(label="포트폴리오 첫 화면", url=top + "index.html")])
    return SimpleNamespace(P=P, SH=SH, MAP=MAP, acts=acts, prj=prj, project=project, rows=rows, theme=theme, metric=metric, place=place,
                           papers=papers, me=me, top=top)


def content():
    S = source()
    SH, acts, prj, project, rows, theme, metric, place = S.SH, S.acts, S.prj, S.project, S.rows, S.theme, S.metric, S.place
    scene = json.loads((DATA / "control_scene.json").read_text(encoding="utf-8"))
    plat, llm, res = theme("platform"), theme("llm"), theme("research")
    power = next(r for r in plat["rows"] if "전력" in r["name"])
    pick = lambda *keys: [m for m in plat["metrics"] if any(k in m["v"] for k in keys)]
    fire, pos = prj["wildfire-capstone"], prj["posco-pospeak"]
    since = "2026.11 – 지금"
    neo = prj["neo"]
    half = dict(when=since, place="공개 데이터 플랫폼", lead=power["text"], rows=[power], groups=[], links=plat["links"])
    screens = [
        dict(id="quake", nav="공개 데이터", when=since, title=SH["platform"]["title"], place="동아시아 지진 · 전국 전력 수요",
             line=acts["personal"]["tagline"] + ".", **plat,
             groups=[dict(h="그 밖의 개인 프로젝트", items=[project("portfolio-site"), project("prep-apps")])]),
        dict(half, id="power", nav="전력 수요", title="전력 수요 예측", line=first(power["text"]), metrics=pick("MAPE", "R²")),
        dict(half, id="sensor", nav="설비 이상", title="설비 이상 탐지", line=first(power["text"].split(". ", 1)[1]), metrics=pick("0.99")),
        dict(id="neo", nav="네오", when=since, title="네오 (NEO)", place="개인 AI 에이전트 · 코드는 비공개", line=neo["tagline"] + ".", lead=neo["summary"] + ".",
             metrics=neo["metrics"], img="assets/photos/neo/데이터_분석_모델은_SQL만_쓰고_네오가_실행해_숫자를_얻음.jpg", cap="네오의 데이터 분석 안내 화면 (예시 자료)",
             groups=[dict(h="한 일", items=[dict(name=x) for x in neo["digest"]["did"]]), dict(h="결과", items=[dict(name=x) for x in neo["digest"]["result"]])],
             links=[dict(label="구조와 자세한 과정", url="projects/neo.html")]),
        dict(id="research", nav="석사 연구", when="2024.03 – 2026.08", title="석사 연구", place="아부다비 해상 (대략 위치)",
             line=acts["grad"]["tagline"] + ".", **res,
             groups=[dict(h="함께한 곳", items=[place("khalifa"), place("calgary")]), dict(h="논문", items=S.papers(lambda y: y >= 2026))]),
        dict(id="fire", nav="산불 예측", when=f"{fire['period']['start']} – {fire['period']['end'][-2:]}", title="산불 확산 예측",
             place="강릉 · 울진 · 군위 · 밀양", line=fire["tagline"] + ".", metrics=[metric("experiments", "F1 0.85")],
             groups=[dict(h="산불 네 건", items=[place(i) for i in ("gangneung", "uljin", "gunwi", "miryang")]),
                     dict(h="자세한 과정", items=[project("wildfire-capstone")])]),
        dict(id="ssafy", nav="SSAFY", when="2026.07 – 지금", title=SH["llm"]["tab"], place="SSAFY 16기 · 한국",
             line=acts["bootcamp"]["tagline"] + ".", **dict(llm, metrics=llm["metrics"] + [metric("experiments", "0.96961")]),
             groups=[dict(h="SSAFY AI 챌린지", items=rows(r for r in SH["experiments"]["rows"] if r.get("project") == "vqa"))]),
        dict(id="pospeak", nav="POSPEAK", when="2025.06 – 08", title="POSPEAK", place="포스코인재창조원 · POSTECH",
             line=pos["tagline"] + ".", lead=pos["digest"]["problem"], metrics=[metric("experiments", "0.74")],
             groups=[dict(h="맡은 일", items=[dict(name=x) for x in pos["digest"]["did"]]),
                     dict(h="결과", items=[dict(name=x) for x in pos["digest"]["result"]])],
             links=[dict(label="자세한 과정", url="projects/posco-pospeak.html")]),
    ]
    return dict(name=S.P["profile"]["name"], screens=screens, me=S.me, big=scene["big"], quads=scene["quads"])


def globe():
    """지구본: 장소별 정거장과 핀 (경력 지도 data/career_map.yaml)"""
    S = source("../")
    SH, MAP, acts, prj, project, theme, metric = S.SH, S.MAP, S.acts, S.prj, S.project, S.theme, S.metric
    scene = json.loads((DATA / "globe_scene.json").read_text(encoding="utf-8"))
    ur, wf, ca, pos = (prj[i] for i in ("undergrad-research", "wildfire-capstone", "calgary-2024", "posco-pospeak"))

    def spot(i):
        c, k = MAP[i], MAP[i]["ko"]
        return dict(id=i, lon=c["lon"], lat=c["lat"], kr=bool(c.get("inset")), name=k["name"], when=k["when"], text=k["desc"],
                    url=f"../projects/{c['link']}.html" if c.get("link") else None)

    def go(i):   # 누르면 그곳으로 날아가는 항목
        x = spot(i)
        return dict(name=x["name"], text=f"{x['when']} · {x['text']}", spot=i)

    def photo(i):
        return dict(img=f"img/{i}.webp", cap=MAP[i]["photo"]["credit"])

    def ko(i, k):
        return MAP[i]["ko"][k]

    more = lambda i: dict(h="자세한 과정", items=[project(i)])
    plat, llm, res = theme("platform"), theme("llm"), theme("research")
    univ = [e for e in S.P["education"] if "전북" in e["school"]]
    stops = [
        dict(id="jeonju", nav="전주", when="2022 – 2026.08", title="전북대학교", place="한국 전주", line=ko("jeonju", "desc"), metrics=[], **photo("jeonju"),
             groups=[dict(h="학력", items=[dict(name=e["school"], text=" ".join(x for x in [e["major"], e["degree"]] if x)) for e in univ]),
                     dict(h="연구", items=[project("undergrad-research"), project("masters")]), dict(h="논문", items=S.papers())]),
        dict(id="ccs", nav="CO₂ 저장소", when="2022 – 2024.02", title="세계 CO₂ 저장소 해석", place="북해 · 중동 · 오세아니아 · 북미", line=ur["tagline"] + ".",
             lead=acts["undergrad"]["summary"], metrics=[dict(v="제1저자", k=ur["key"])], **photo("sleipner"),
             groups=[dict(h="지구본에서 가 보기", items=[go(i) for i in scene["ccs"]]), dict(h="논문", items=S.papers(lambda y: y < 2026)), more("undergrad-research")]),
        dict(id="fire", nav="산불", when=f"{wf['period']['start']} – {wf['period']['end'][-2:]}", title="산불 확산 예측", place="강릉 · 울진 · 군위 · 밀양",
             line=wf["tagline"] + ".", metrics=[metric("experiments", "F1 0.85")], img="img/fire.webp", cap="학습하지 않은 강릉 산불. 위는 실제, 아래는 모델 예측",
             groups=[dict(h="산불 네 건", items=[go(i) for i in ("gangneung", "uljin", "gunwi", "miryang")]), more("wildfire-capstone")]),
        dict(id="forge", nav="유타", when=ko("forge", "when"), title="Utah FORGE 지열 부지", place="미국 유타", line=ko("forge", "desc"), metrics=[], **photo("forge"),
             groups=[dict(h="수상", items=[dict(name=a["name"], text=f"{a['org']} · {a['date']}") for a in S.P["awards"] if "유타" in a["name"]]), more("undergrad-research")]),
        dict(id="calgary", nav="캘거리", when=ko("calgary", "when"), title="캘거리대학교 파견", place="캐나다 캘거리", line=ca["tagline"] + ".", lead=ko("calgary", "desc"),
             metrics=[], **photo("calgary"), groups=[dict(h="가까운 곳", items=[go("kananaskis")]), more("calgary-2024")]),
        dict(id="ghasha", nav="아부다비", when="2024.03 – 2026.08", title="가샤 지역 석사 연구", place="아부다비 해상 (대략 위치)", line=acts["grad"]["tagline"] + ".", **res,
             img="img/fig11.webp", cap="석사 학위논문 Fig. 11: 기반암(SLFI)과 암염(DLFI)의 공간분포",
             groups=[dict(h="함께한 곳", items=[go("khalifa"), go("calgary")]), dict(h="논문", items=S.papers(lambda y: y >= 2026))]),
        dict(id="pohang", nav="포항", when="2025.06 – 08", title="POSPEAK", place="포스코인재창조원 · POSTECH", line=pos["tagline"] + ".", lead=pos["digest"]["problem"],
             metrics=[metric("experiments", "0.74")], img="img/pospeak.webp", cap="팀이 만든 KILL KONG 앱 화면",
             groups=[dict(h="맡은 일", items=[dict(name=x) for x in pos["digest"]["did"]]), dict(h="결과", items=[dict(name=x) for x in pos["digest"]["result"]])],
             links=[dict(label="자세한 과정", url="../projects/posco-pospeak.html")]),
        dict(id="ssafy", nav="SSAFY", when="2026.07 – 지금", title=SH["llm"]["tab"], place="SSAFY 16기 · 한국", line=acts["bootcamp"]["tagline"] + ".",
             img="../control/scr/ssafy.webp", cap="어른 연습장 첫 화면", **dict(llm, metrics=llm["metrics"] + [metric("experiments", "0.96961")]),
             groups=[dict(h="SSAFY AI 챌린지", items=S.rows(r for r in SH["experiments"]["rows"] if r.get("project") == "vqa"))]),
        dict(id="now", nav="지금", when="2026.11 – 지금", title=SH["platform"]["title"], place="동아시아 지진 · 전국 전력 수요", line=acts["personal"]["tagline"] + ".",
             img="img/quake.webp", cap="지진 파이프라인 대시보드 (USGS 동아시아 M4+)", **plat,
             groups=[dict(h="그 밖의 개인 프로젝트", items=[project("neo"), project("portfolio-site"), project("prep-apps")])]),
        S.me,
    ]
    return dict(name=S.P["profile"]["name"], stops=stops, spots=[spot(i) for i in MAP], quakes=scene["quakes"], isles=scene["isles"])


def build(env, data):
    room, glb = DOCS / "control", DOCS / "globe"
    room.mkdir(exist_ok=True)
    glb.mkdir(exist_ok=True)
    prof = data["profile"]
    dump = lambda f, x: f.write_text(json.dumps(x, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    c, g = content(), globe()
    dump(room / "content.json", c)
    dump(glb / "content.json", g)
    # '전체 내용': 첫 화면의 HTML 안에 그대로 들어 있어 자바스크립트가 없어도 읽힘. 묶음에 안 나온 프로젝트 페이지는 '더 보기'로 채움
    S = data.get("showcase") or {}
    shown = {x.get("project") for t in S.get("themes") or [] for x in t.get("rows") or []} | {x.get("project") for x in S.get("others") or []}
    rest = [p for a in data["activities"] for p in a.get("projects") or [] if p["id"] not in shown]
    (DOCS / "room.html").write_text(env.get_template("control.html.j2").render(
        rest_projects=rest, **data), encoding="utf-8")
    (room / "index.html").write_text(moved("3D 관제실", "../", "room.html", "#room"), encoding="utf-8")
    (DOCS / "onepage.html").write_text(moved("포트폴리오", "./"), encoding="utf-8")
    card(room)
    (glb / "index.html").write_text(env.get_template("globe.html.j2").render(stops=g["stops"], spots=g["spots"], **data), encoding="utf-8")
