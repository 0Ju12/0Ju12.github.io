"""심화 면접 자료: 공개 원본과 어긋나지 않는지, 답변 예시가 저장소에 풀린 채로 없는지."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import interview


class DeepInterview(unittest.TestCase):
    def test_every_decision_and_fix_is_covered_without_sealed_answers(self):
        themes = interview.deep([])["themes"]
        items = [i for t in themes for i in t["items"]]
        self.assertEqual([len(t["items"]) for t in themes], [5, 7, 3, 4])
        self.assertEqual(len({i["id"] for i in items}), len(items))
        self.assertTrue(all(i["facts"] and i["say"] == "" and i["tail"] == [] for i in items))

    def test_sealed_answers_are_joined_by_id(self):
        out = interview.deep([{"id": "ms-check", "say": "예시", "tail": [{"q": "왜?", "a": "답"}]}])
        hit = [i for t in out["themes"] for i in t["items"] if i["say"]]
        self.assertEqual([(i["id"], len(i["tail"])) for i in hit], [("ms-check", 1)])

    def test_answers_are_committed_only_sealed(self):
        rec = json.loads((ROOT / "content/private_sealed/interview_deep_json.sealed.json").read_text(encoding="utf-8"))
        self.assertEqual((set(rec), rec["name"]), ({"v", "name", "key", "nonce", "ct"}, "interview_deep.json"))
        self.assertNotIn("say:", (ROOT / "data/interview_deep.yaml").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
