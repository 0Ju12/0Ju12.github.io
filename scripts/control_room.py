"""관제실 버전 — 같은 포트폴리오를 3D 관제실 화면으로 보여 주는 두 번째 페이지 (docs/control/)

build.py 가 부릅니다. 글과 수치는 새로 쓰지 않고 data/*.yaml 에서 뽑아 docs/control/content.json 으로 냅니다.
3D를 못 그리는 기기에는 still·still_dim.webp 를 대신 보여 줍니다.
그림(day·glow·aux·still·scr/*.webp)은 미리 만들어 둔 파일이라, 벽 화면 속 그래프는 yaml 을 고쳐도 바뀌지 않습니다.
"""
import json
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
DATA, OUT = ROOT / "data", ROOT / "docs" / "control"
TOP = "../"   # docs/control/ 에서 본 사이트 첫 화면


def first(text):
    return text.split(". ")[0].rstrip(".") + "."


def content():
    load = lambda n: yaml.safe_load((DATA / n).read_text(encoding="utf-8"))
    P, SH, MAP = load("portfolio.yaml"), {t["id"]: t for t in load("showcase.yaml")["themes"]}, load("career_map.yaml")
    MAP = {c["id"]: c for c in (MAP if isinstance(MAP, list) else next(v for v in MAP.values() if isinstance(v, list)))}
    scene = json.loads((DATA / "control_scene.json").read_text(encoding="utf-8"))
    acts = {a["id"]: a for a in P["activities"]}
    prj = {p["id"]: p for a in P["activities"] for p in a.get("projects") or []}

    def url(x):
        if x.get("project"):
            return f"{TOP}projects/{x['project']}.html"
        return x["url"] if x["url"].startswith("http") else TOP + x["url"]

    def project(i):
        p = prj[i]
        return dict(name=p["short"], text=f"{p['tagline']}. {p['key']}", url=f"{TOP}projects/{i}.html")

    def rows(items):
        return [dict(name=r["name"], text=r["text"], url=url(r)) for r in items]

    def theme(i):
        t = SH[i]
        return dict(lead=t["lead"], metrics=[dict(v=m["v"], k=m["k"]) for m in t["metrics"]], rows=rows(t["rows"]),
                    links=[dict(label=x["label"], url=url(x)) for x in t["links"]])

    def metric(i, part):
        return next(dict(v=m["v"], k=m["k"]) for m in SH[i]["metrics"] if part in m["v"])

    def place(i):   # 경력 지도의 장소 한 곳
        k = MAP[i]["ko"]
        return dict(name=k["name"], text=f"{k['when']} · {k['desc']}")

    papers = [dict(name=x["title"], text=f"{x['venue']} · {x['year']}", url=x["url"])
              for x in P["publications"] if x["kind"] == "논문" and x["year"] >= 2026]
    plat, llm, res = theme("platform"), theme("llm"), theme("research")
    power = next(r for r in plat["rows"] if "전력" in r["name"])
    pick = lambda *keys: [m for m in plat["metrics"] if any(k in m["v"] for k in keys)]
    fire, pos, prof = prj["wildfire-capstone"], prj["posco-pospeak"], P["profile"]
    since = "2026.11 – 지금"
    half = dict(when=since, place="공개 데이터 플랫폼", lead=power["text"], rows=[power], groups=[], links=plat["links"])
    screens = [
        dict(id="quake", nav="공개 데이터", when=since, title=SH["platform"]["title"], place="동아시아 지진 · 전국 전력 수요",
             line=acts["personal"]["tagline"] + ".", **plat,
             groups=[dict(h="그 밖의 개인 프로젝트", items=[project("portfolio-site"), project("prep-apps")])]),
        dict(half, id="power", nav="전력 수요", title="전력 수요 예측", line=first(power["text"]), metrics=pick("MAPE", "R²")),
        dict(half, id="sensor", nav="설비 이상", title="설비 이상 탐지", line=first(power["text"].split(". ", 1)[1]), metrics=pick("0.99")),
        dict(id="research", nav="석사 연구", when="2024.03 – 2026.08", title="석사 연구", place="아부다비 해상 (대략 위치)",
             line=acts["grad"]["tagline"] + ".", **res,
             groups=[dict(h="함께한 곳", items=[place("khalifa"), place("calgary")]), dict(h="논문", items=papers)]),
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
             links=[dict(label="자세한 과정", url=f"{TOP}projects/posco-pospeak.html")]),
    ]

    def school(e):
        t = e["period"]
        return " ".join(x for x in [e["major"], e["degree"], "· " + (t["start"] + " – " if t["start"] else "~ ") + t["end"]] if x)

    body = P["pitch"]["body"]
    me = dict(id="me", nav="소개", when=prof["background"], place="여기까지 오는 동안", title="소개와 이력", line=first(body), lead=body, groups=[
        dict(h="학력 · 교육", items=[dict(name=e["school"], text=school(e)) for e in P["education"]]),
        dict(h="수상 · 자격", items=[dict(name=a["name"], text=f"{a['org']} · {a['date']}") for a in P["awards"] + P["certifications"]]),
        dict(h="일하는 방식", items=[dict(name=w.split(":", 1)[0], text=w.split(":", 1)[1].strip()) for w in P["workstyle"]]),
        dict(h="기술", items=[dict(name=s["category"], text=" · ".join(s["items"])) for s in P["skills"]]),
    ], links=[dict(label="이력서", url=TOP + "cv.html"), dict(label="한 장으로 보기", url=TOP + "index.html")])
    return dict(name=prof["name"], h1=P["pitch"]["h1"], role=prof["title"], screens=screens, me=me, big=scene["big"], quads=scene["quads"])


def build(env, data):
    OUT.mkdir(exist_ok=True)
    prof = data["profile"]
    github = next(x["url"] for x in prof["links"] if "github" in x["label"].lower())
    (OUT / "index.html").write_text(env.get_template("control.html.j2").render(
        title=f"{prof['name']}의 관제실 — 3D 포트폴리오", desc="벽에 걸린 화면 일곱 개를 눌러 프로젝트를 하나씩 보는 3D 포트폴리오입니다.",
        github=github, **data), encoding="utf-8")
    (OUT / "content.json").write_text(json.dumps(content(), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
