import contextlib
import importlib.util
import io
import json
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("live_numbers", ROOT / "scripts" / "live_numbers.py")
ln = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ln)

FACTS = {
    "프로젝트 수": 21,
    "자동 테스트 수": 301,
    "테스트가 있는 폴더 수": 20,
    "웨어하우스 모델 수": 50,
    "dbt 테스트 수": 140,
    "데이터 직무 공고": {
        "건수": 1234,
        "시작": "2026-11-13",
        "끝": "2027-02-01",
        "직무": {
            ln.DE: {"건수": 400, "기술": {"SQL": 77.5, "Spark": 41.2}},
            ln.DA: {"건수": 300, "기술": {"SQL": 44.4, "Tableau": 18.0}},
        },
    },
}


def texts():
    return {f: (ROOT / "data" / f).read_text(encoding="utf-8") for f in {r[0] for r in ln.RULES}}


class LiveNumbers(unittest.TestCase):
    def test_every_rule_finds_its_sentence(self):
        _, missing = ln.apply(texts(), ln.values(FACTS))
        self.assertEqual(missing, [])

    def test_only_the_numbers_change(self):
        new, _ = ln.apply(texts(), ln.values(FACTS))
        ko = new[ln.KO]
        self.assertIn("관제하는 프로젝트 21개", ko)
        self.assertIn("프로젝트 21개 합계 자동 테스트 301개", ko)
        self.assertIn("자동 테스트 301개(20개 폴더)", ko)
        self.assertIn("SQL 78%·Spark 41%, 분석가 공고 SQL 44%·Tableau 18% (해외 공고 1,234건, 2026-11-13~2027-02-01", ko)
        self.assertIn('tagline: "21 projects that collect', new[ln.EN])
        strip = lambda s: "".join(c for c in s if not c.isdigit() and c != ",")
        for f, old in texts().items():
            self.assertEqual(strip(old), strip(new[f]), f)

    def test_missing_value_keeps_the_whole_sentence(self):
        facts = {k: v for k, v in FACTS.items() if k != "자동 테스트 수"}
        new, _ = ln.apply(texts(), ln.values(facts))
        old = texts()[ln.KO]
        line = next(s for s in old.splitlines() if "합계 자동 테스트" in s)
        self.assertIn(line, new[ln.KO])

    def test_bad_or_missing_file_does_not_stop_the_deploy(self):
        before = texts()
        with tempfile.TemporaryDirectory() as d, contextlib.redirect_stdout(io.StringIO()):
            bad = Path(d) / "facts.json"
            for body in ("{", "[]", json.dumps({"데이터 직무 공고": {"건수": 1}})):
                bad.write_text(body, encoding="utf-8")
                self.assertEqual(ln.main([str(bad)]), 0)
            self.assertEqual(ln.main([str(Path(d) / "none.json")]), 0)
        self.assertEqual(before, texts())


if __name__ == "__main__":
    unittest.main()
