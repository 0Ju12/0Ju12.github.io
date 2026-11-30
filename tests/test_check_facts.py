import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location(
    "check_facts", Path(__file__).resolve().parent.parent / "scripts" / "check_facts.py"
)
cf = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cf)

FACTS = {
    name: "3.23" if unit else "0.81 ± 0.10" for name, unit in cf.STATIC.items()
} | {cf.LIVE_B: "1.11 ± 0.045"}


class CheckFacts(unittest.TestCase):
    def test_missing_static_value_is_error(self):
        errors, _ = cf.check(FACTS, "MAPE 3.23% · 0.81 ± 0.10")
        self.assertEqual(errors, [])
        errors, _ = cf.check(
            FACTS | {"일 최대수요 MAPE": "2.50"}, "MAPE 3.23% · 0.81 ± 0.10"
        )
        self.assertEqual(len(errors), 1)

    def test_b_value_drift_is_only_warning(self):
        errors, warnings = cf.check(FACTS, "MAPE 3.23% 0.81 ± 0.10 b = 1.30 ± 0.05")
        self.assertEqual((errors, len(warnings)), ([], 1))

    def test_fixed_daily_count_is_error(self):
        errors, _ = cf.check(FACTS, "MAPE 3.23% 0.81 ± 0.10 동아시아 M4+ 2,474건")
        self.assertEqual(len(errors), 1)

    def test_real_portfolio_matches_current_results(self):
        errors, _ = cf.check(
            {
                "전력 예측 MAPE (롤링 CV로 고른 앙상블)": "3.23",
                "전력 예측 MAPE (기온 예보 없이)": "3.44",
                "일 최대수요 MAPE": "2.64",
                "기준선(지난주 같은 시각) MAPE": "6.17",
                "밸브 진단 RF (시계열 CV 5겹)": "0.81 ± 0.10",
                "밸브 진단 LDA (시계열 CV 5겹)": "0.99 ± 0.02",
                "설비 사이클 수": "2,205",
            },
            cf.text(),
        )
        self.assertEqual(errors, [])


if __name__ == "__main__":
    unittest.main()
