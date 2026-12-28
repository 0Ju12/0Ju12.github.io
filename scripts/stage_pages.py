"""같은 내용을 다른 모습으로 보여 주는 두 페이지 — 구슬 기계 docs/marble/ · 팝업북 docs/popup/

build.py 가 control_room.py 다음에 부릅니다. 글과 수치는 새로 쓰지 않고 관제실·지구본과 같은 곳(control_room.source · globe)에서 가져옵니다.
그림(docs/marble/*.webp · docs/popup/*.webp)은 미리 그려 둔 파일이라, 그림 속 화면과 숫자는 yaml 을 고쳐도 바뀌지 않습니다.
docs/marble/path.json 은 그림을 그릴 때 함께 만든 구슬 길 좌표입니다.
"""
import json
from pathlib import Path

import control_room as room

DOCS = Path(__file__).resolve().parent.parent / "docs"


def _stops():
    G = {s["id"]: s for s in room.globe()["stops"]}
    fix = lambda x: {k: v for k, v in x.items() if k != "spot"}   # 지구본에서만 쓰는 '날아가기' 표시는 뺌
    return {i: dict(s, groups=[dict(h=g["h"], items=[fix(x) for x in g["items"]]) for g in s.get("groups") or []]) for i, s in G.items()}


def _part(stop, *heads):
    return [g for g in stop["groups"] if g["h"] in heads]


def marble():
    """데이터 한 건이 지나는 순서(수집 → 정제 → 모델 → 검증 → 결과)대로 고른 다섯 가지 일과 소개"""
    G, S, sensor = _stops(), room.source("../"), next(x for x in room.content()["screens"] if x["id"] == "sensor")
    ex, me = S.theme("experiments"), G["me"]
    model = dict(id="model", nav="모델", when="2023 – 2026", title=S.SH["experiments"]["tab"], place="산불 확산 예측 · POSPEAK · SSAFY AI 챌린지", line=room.first(ex["lead"]), lead=ex["lead"],
                 metrics=[S.metric("experiments", k) for k in ("0.74", "F1 0.85", "0.96961")], rows=ex["rows"], links=ex["links"], groups=[], img="img/fire.webp", cap=G["fire"]["cap"])
    row = next(r for r in S.theme("platform")["rows"] if "전력" in r["name"])
    check = dict(id="check", nav="검증", when=sensor["when"], title=sensor["title"], place="데이터 누수 찾기", line=sensor["line"], lead=row["text"], img="../control/scr/sensor.webp", cap="시계열로 나눠 다시 검증한 설비 이상 탐지",
                 metrics=[S.metric("platform", "0.99"), S.metric("platform", "MAPE")], rows=[row], groups=_part(me, "일하는 방식"), links=[])
    return [dict(G["now"], id="collect", nav="수집"), dict(G["ghasha"], id="clean", nav="정제"), model, check, dict(G["ssafy"], id="result", nav="결과"), dict(me, nav="소개")]


def popup():
    """펼친 면 하나에 한 시기. 최근 일부터 거꾸로 넘김"""
    G = _stops()
    ccs, fire = G["ccs"], G["fire"]
    under = dict(ccs, id="under", nav="학부 연구", title="CO₂ 저장소와 산불 예측", place="전북대학교 자원에너지공학과", metrics=ccs["metrics"] + fire["metrics"],
                 groups=_part(ccs, "논문", "자세한 과정") + [dict(h="산불 확산 예측", items=[x for g in _part(fire, "자세한 과정") for x in g["items"]])])
    return [dict(G["now"], nav="공개 데이터"), G["ssafy"], dict(G["pohang"], nav="POSPEAK"), dict(G["ghasha"], nav="석사 연구"), under, G["me"]]


def build(env, data):
    path = DOCS / "marble" / "path.json"
    for name, stops, more in (("marble", marble, {"path": path.read_text(encoding="utf-8").strip() if path.exists() else "{}"}), ("popup", popup, {})):
        if not (DOCS / name).exists():
            continue
        html = env.get_template(f"{name}.html.j2").render(stops=stops(), **more, **data)
        assert html.lstrip().lower().startswith("<!doctype") and "#}" not in html, f"{name}: 템플릿 주석이 화면에 새어 나옴"
        (DOCS / name / "index.html").write_text(html, encoding="utf-8")
