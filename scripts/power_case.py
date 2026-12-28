"""전력 데이터 사례 한 장 → docs/projects/power.html (숫자: data/power_case.json, 만드는 법: scripts/power_case_data.py)"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "power_case.json"
OUT = ROOT / "docs" / "projects" / "power.html"


def build(env, data):
    pc = json.loads(DATA.read_text(encoding="utf-8"))
    OUT.write_text(env.get_template("power_case.html.j2").render(pc=pc, **data), encoding="utf-8")
