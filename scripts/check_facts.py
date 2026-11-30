"""포트폴리오·이력서에 적은 data-projects 숫자가 그 저장소의 실제 결과와 같은지 확인합니다.

data-projects 는 결과 파일에서 숫자를 다시 읽어 facts.json 을 만듭니다(scripts/check_numbers.py).
여기서는 그 파일을 받아, 고정된 결과(전력 예측 MAPE·설비 진단 정확도)는 data/*.yaml 에 글자 그대로 있는지,
매일 바뀌는 지진 b값은 적힌 값이 오늘 추정의 ±2σ 안인지 봅니다.

    python scripts/check_facts.py            # 받아서 확인 (받지 못하면 경고만 하고 통과)
    python scripts/check_facts.py FILE       # 내려받은 facts.json 으로 확인 (테스트용)

고정된 결과가 다르면 실패(배포 중단), b값이 벗어나면 경고만 냅니다(매일 바뀌므로 다른 배포를 막지 않음).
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
FILES = [
    "portfolio.yaml",
    "portfolio.en.yaml",
    "case_notes.yaml",
    "metric_evidence.yaml",
    "metric_evidence.en.yaml",
]

# 포트폴리오에 실제로 적은 고정 결과만 (facts.json 의 이름 → 붙일 단위)
STATIC = {
    "전력 예측 MAPE (롤링 CV로 고른 앙상블)": "%",
    "전력 예측 MAPE (기온 예보 없이)": "%",
    "일 최대수요 MAPE": "%",
    "기준선(지난주 같은 시각) MAPE": "%",
    "밸브 진단 RF (시계열 CV 5겹)": "",
    "밸브 진단 LDA (시계열 CV 5겹)": "",
    "설비 사이클 수": "",
}
LIVE_B = "동아시아 M4+ b값"


def text() -> str:
    return "\n".join(
        (ROOT / "data" / f).read_text(encoding="utf-8")
        for f in FILES
        if (ROOT / "data" / f).exists()
    )


def check(facts: dict, body: str) -> tuple[list[str], list[str]]:
    errors, warnings = [], []
    for name, unit in STATIC.items():
        if name not in facts:
            warnings.append(f"facts.json 에 '{name}' 이(가) 없음")
        elif f"{facts[name]}{unit}" not in body:
            errors.append(
                f"'{name}' 실제 결과 {facts[name]}{unit} 이(가) 포트폴리오 data/*.yaml 에 없음 — 옛 숫자가 남았는지 확인"
            )
    if LIVE_B in facts:
        b, s = (float(x) for x in facts[LIVE_B].split("±"))
        for m in re.finditer(r"b = ([\d.]+) ± ([\d.]+)", body):
            if abs(float(m.group(1)) - b) > 2 * s:
                warnings.append(f"지진 b값 {m.group(0)} ↔ 오늘 {facts[LIVE_B]} (2σ 밖)")
    # 매일 늘어나는 지진 건수를 고정 숫자로 적지 않기
    for m in re.finditer(r"M4\+ ([\d,]{4,})건|on ([\d,]{4,}) events", body):
        errors.append(f"매일 바뀌는 지진 건수를 고정 숫자로 적음: '{m.group(0)}'")
    return errors, warnings


def main(argv: list[str]) -> int:
    try:
        if argv:
            facts = json.loads(Path(argv[0]).read_text(encoding="utf-8"))
        else:
            with urllib.request.urlopen(URL, timeout=20) as f:
                facts = json.load(f)
    except (
        OSError,
        ValueError,
    ) as e:  # 네트워크·파일 없음·깨진 JSON 은 배포를 막지 않음
        print(
            f"::warning::facts.json 을 받지 못해 숫자 대조를 건너뜀: {type(e).__name__}"
        )
        return 0
    errors, warnings = check(facts, text())
    gh = "GITHUB_ACTIONS" in os.environ
    for w in warnings:
        print(f"::warning::{w}" if gh else f"경고: {w}")
    for e in errors:
        print(f"::error::{e}" if gh else f"오류: {e}")
    print(f"data-projects 숫자 대조: 오류 {len(errors)} · 경고 {len(warnings)}")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
