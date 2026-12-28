"""전력 데이터 사례 페이지의 숫자가 함께 저장한 시간별 값과 맞는지"""

import json
import unittest
from pathlib import Path

PC = json.loads((Path(__file__).resolve().parent.parent / "data" / "power_case.json").read_text(encoding="utf-8"))


def mape(pred, act):
    return sum(abs(p - a) / a for p, a in zip(pred, act)) / len(act) * 100


class PowerCase(unittest.TestCase):
    def test_day_errors_match_hourly_values(self):
        d = PC["day"]
        self.assertEqual((len(d["raw"]), len(d["model"]), len(d["naive"])), (24, 24, 24))
        self.assertAlmostEqual(mape(d["model"], d["raw"]), d["model_mape"], delta=0.01)
        self.assertAlmostEqual(mape(d["naive"], d["raw"]), d["naive_mape"], delta=0.01)
        self.assertAlmostEqual(sum(d["raw"]) / 24000, d["mean_gw"], delta=0.05)

    def test_story_day_is_the_worst_day(self):
        days = PC["replay"]["days"]
        self.assertEqual(max(days, key=lambda x: x[1])[0], PC["day"]["date"])
        self.assertAlmostEqual(sum(x[1] for x in days) / len(days), PC["replay"]["model"], delta=0.01)
        self.assertAlmostEqual(sum(x[2] for x in days) / len(days), PC["replay"]["naive"], delta=0.01)
        self.assertEqual(sum(x[1] < x[2] for x in days), PC["replay"]["better"])

    def test_model_count_is_the_sum_of_layers(self):
        self.assertEqual(sum(len(v) for v in PC["dbt"]["lineage"].values()), PC["dbt"]["power"])
        self.assertEqual(PC["dbt"]["runs"], PC["dbt"]["runs_ok"])


if __name__ == "__main__":
    unittest.main()
