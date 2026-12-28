"""포트폴리오에 적은 공개 데이터 프로젝트의 '늘어나는 숫자'를 오늘 값으로 바꿉니다.

테스트 수·프로젝트 수·웨어하우스 모델 수·채용 공고 비율은 저장소가 자라면서 바뀝니다. 손으로 고치면 금방 묵으므로,
data-projects 가 매일 결과에서 다시 만드는 facts.json 을 받아 data/*.yaml 의 그 숫자만 바꿉니다.
배포할 때 build.py 보다 먼저 돌고, 바뀐 글은 그 배포에만 쓰입니다(저장소의 글은 그대로 두는 예비본).

    python scripts/live_numbers.py            # 받아서 바꾸기 (못 받으면 적혀 있는 숫자를 그대로 씀)
    python scripts/live_numbers.py FILE       # 내려받은 facts.json 으로

블로그 글의 숫자는 쓴 날의 기록이라 바꾸지 않습니다.
"""

from __future__ import annotations

import json
import os
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
URL = "https://raw.githubusercontent.com/0Ju12/data-projects/main/facts.json"
KO, EN = "portfolio.yaml", "portfolio.en.yaml"
DE, DA = "Data Engineer", "Data Analyst"

# (파일, 찾을 글, 채울 이름들). 괄호로 묶은 자리마다 이름 하나의 오늘 값이 들어갑니다.
RULES = [
    (KO, r"관제하는 프로젝트 (\d+)개", ["projects"]),
    (KO, r"자동 테스트 (\d+)개\((\d+)개 폴더\)", ["tests", "folders"]),
    (KO, r"프로젝트 (\d+)개 합계 자동 테스트 (\d+)개", ["projects", "tests"]),
    (KO, r"모델 (\d+)개\(분석 표 \d+개\) · dbt 테스트 (\d+)개", ["models", "dbt"]),
    (KO, r"분석 표 \d+개, 테스트 (\d+)개", ["dbt"]),
    (KO, r"데이터 엔지니어 공고 SQL (\d+)%·Spark (\d+)%, 분석가 공고 SQL (\d+)%·Tableau (\d+)%", ["de_sql", "de_spark", "da_sql", "da_tableau"]),
    (KO, r"해외 공고 ([\d,]+)건, ([\d-]+)~([\d-]+)", ["posts", "since", "until"]),
    (EN, r"^( *tagline: \")(\d+) projects that collect", [None, "projects"]),
    (EN, r"(\d+) automated tests across the (\d+) projects", ["tests", "projects"]),
    (EN, r"(\d+) automated tests across (\d+) folders", ["tests", "folders"]),
    (EN, r"analysis warehouse \(\d+ dbt analysis tables, (\d+) tests", ["dbt"]),
    (EN, r"(\d+) models \(\d+ analysis tables\) · (\d+) dbt tests", ["models", "dbt"]),
    (EN, r"6 sources · (\d+) models · (\d+) data tests", ["models", "dbt"]),
    (EN, r"mention SQL (\d+)% and Spark (\d+)%, data-analyst postings SQL (\d+)% and Tableau (\d+)%", ["de_sql", "de_spark", "da_sql", "da_tableau"]),
    (EN, r"\(([\d,]+) overseas postings, ([\d-]+) to ([\d-]+)", ["posts", "since", "until"]),
    ("retro.yaml", r"모델 (\d+)개 · 테스트 (\d+)개", ["models", "dbt"]),
    ("retro.yaml", r"해외 공고 ([\d,]+)건을", ["posts"]),
    ("retro.yaml", r"\((\d+) models, (\d+) tests\)", ["models", "dbt"]),
    ("retro.yaml", r"([\d,]+) overseas postings", ["posts"]),
    ("architecture.yaml", r"모델 (\d+)개 · 테스트 (\d+)개", ["models", "dbt"]),
    ("architecture.yaml", r"(\d+) models · (\d+) tests", ["models", "dbt"]),
    ("showcase.yaml", r"데이터 품질 테스트 (\d+)개", ["dbt"]),
    ("showcase_deep.yaml", r'v: "(\d+)개", v_en: "(\d+)", k: "파이썬 자동 테스트"', ["tests", "tests"]),
    ("showcase_deep.yaml", r'v: "(\d+)개", v_en: "(\d+)", k: "dbt 데이터 테스트"', ["dbt", "dbt"]),
]


def pct(x: float) -> str:
    return str(int(x + 0.5))


def values(facts: dict) -> dict[str, str]:
    """facts.json → 채울 값. 없는 것은 빼고 돌려줘 그 숫자는 그대로 둡니다."""
    out = {}
    for name, key in {
        "projects": "프로젝트 수",
        "tests": "자동 테스트 수",
        "folders": "테스트가 있는 폴더 수",
        "models": "웨어하우스 모델 수",
        "dbt": "dbt 테스트 수",
    }.items():
        if isinstance(facts.get(key), int) and facts[key] > 0:
            out[name] = str(facts[key])
    jobs = facts.get("데이터 직무 공고")
    if jobs:
        out |= {"posts": f"{jobs['건수']:,}", "since": jobs["시작"], "until": jobs["끝"]}
        for short, role in (("de", DE), ("da", DA)):
            for skill in ("SQL", "Spark", "Tableau"):
                share = jobs["직무"].get(role, {}).get("기술", {}).get(skill)
                if share is not None:
                    out[f"{short}_{skill.lower()}"] = pct(share)
    return out


def fill(text: str, pattern: str, names: list[str | None], vals: dict[str, str]) -> tuple[str, int]:
    """pattern 의 괄호 자리만 바꿈. 값이 하나라도 없으면 그 문장은 그대로 둠(반만 새 숫자가 되지 않게)."""
    if any(n and n not in vals for n in names):
        return text, len(re.findall(pattern, text, re.M))

    def one(m: re.Match) -> str:
        s, base = m.group(0), m.start()
        for i in range(len(names), 0, -1):
            if names[i - 1]:
                s = s[: m.start(i) - base] + vals[names[i - 1]] + s[m.end(i) - base :]
        return s

    return re.subn(pattern, one, text, flags=re.M)


def apply(texts: dict[str, str], vals: dict[str, str]) -> tuple[dict[str, str], list[str]]:
    out, missing = dict(texts), []
    for file, pattern, names in RULES:
        out[file], n = fill(out[file], pattern, names, vals)
        if not n:
            missing.append(f"{file}: {pattern}")
    return out, missing


def main(argv: list[str]) -> int:
    try:
        if argv:
            facts = json.loads(Path(argv[0]).read_text(encoding="utf-8"))
        else:
            with urllib.request.urlopen(URL, timeout=20) as f:
                facts = json.load(f)
        vals = values(facts)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as e:  # 자료 문제로 배포를 막지 않음
        print(f"늘어나는 숫자: 적혀 있는 값을 그대로 씀 — {type(e).__name__}: {e}")
        return 0
    old = {f: (ROOT / "data" / f).read_text(encoding="utf-8") for f in dict.fromkeys(r[0] for r in RULES)}
    new, missing = apply(old, vals)
    for f in old:
        if new[f] != old[f]:
            (ROOT / "data" / f).write_text(new[f], encoding="utf-8")
    for m in missing:
        print(("::warning::" if "GITHUB_ACTIONS" in os.environ else "경고: ") + f"바꿀 문장을 찾지 못함 {m}")
    print(f"늘어나는 숫자: 파일 {sum(new[f] != old[f] for f in old)}개를 오늘 값으로 바꿈 {vals}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
