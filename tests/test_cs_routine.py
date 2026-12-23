"""CS 기초 루틴 개념 자료(data/cs_routine.yaml)의 형식: 화면과 기록 저장이 기대하는 모양을 지키는지"""
import re
import unittest
from collections import Counter
from datetime import date
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]


class CsRoutineDataTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = yaml.safe_load((ROOT / 'data/cs_routine.yaml').read_text(encoding='utf-8'))
        cls.concepts = cls.data['concepts']

    def test_ids_are_unique_and_accepted_by_the_record_validator(self):
        ids = [c['id'] for c in self.concepts]
        self.assertEqual(len(ids), len(set(ids)))
        # templates/interview/state.js.j2 의 validateCS 와 같은 규칙 — 어긋나면 백업을 가져올 때 거부됨
        rule = re.search(r"if\(!/(\^\[a-z0-9-\]\{1,60\}\$)/\.test\(k\)", (ROOT / 'templates/interview/state.js.j2').read_text(encoding='utf-8'))
        self.assertIsNotNone(rule, 'validateCS 의 id 규칙이 바뀌었으면 이 테스트도 맞출 것')
        for i in ids:
            self.assertRegex(i, rule[1])

    def test_every_area_has_concepts_and_every_concept_has_an_area(self):
        areas = [a['id'] for a in self.data['areas']]
        self.assertEqual(len(areas), len(set(areas)))
        self.assertEqual(set(areas), {c['area'] for c in self.concepts})
        for a in self.data['areas']:
            self.assertTrue(a['name'].strip())
            self.assertRegex(a['color'], r'^#[0-9a-f]{6}$')

    def test_concepts_fill_all_five_steps(self):
        for c in self.concepts:
            with self.subTest(c['id']):
                for k in ('title', 'one'):
                    self.assertTrue(isinstance(c[k], str) and c[k].strip())
                self.assertGreaterEqual(len(c['points']), 2)
                self.assertTrue(all(isinstance(p, str) and p.strip() for p in c['points']))
                self.assertGreaterEqual(len(c['tails']), 1)
                for tail in c['tails']:   # 화면이 첫 '→' 로 질문과 답할 방향을 나눔
                    q, arrow, a = tail.partition('→')
                    self.assertTrue(q.strip() and arrow and a.strip(), tail)
                if 'link' in c:
                    self.assertTrue(isinstance(c['link'], str) and c['link'].strip())

    def test_quiz_has_four_distinct_options_and_a_valid_answer(self):
        for c in self.concepts:
            with self.subTest(c['id']):
                k = c['check']
                self.assertTrue(k['q'].strip() and k['why'].strip())
                self.assertTrue(all(isinstance(o, str) for o in k['o']))
                self.assertEqual(len(set(k['o'])), 4)
                self.assertEqual(len(k['o']), 4)
                self.assertIn(k['a'], range(4))

    def test_quiz_answers_are_spread_over_the_four_positions(self):
        n = Counter(c['check']['a'] for c in self.concepts)
        for pos in range(4):   # 한 칸만 찍어도 맞는 일이 없게: 자리마다 15~35%
            self.assertTrue(0.15 <= n[pos] / len(self.concepts) <= 0.35, dict(n))

    def test_routine_settings_match_the_weekly_goal(self):
        self.assertIsInstance(date.fromisoformat(self.data['updated']), date)
        self.assertEqual(len(self.data['routine']['steps']), 5)
        weekly = yaml.safe_load((ROOT / 'data/prep.yaml').read_text(encoding='utf-8'))['weekly']
        goal = next(w for w in weekly if w['id'] == 'cs')
        self.assertEqual(goal['target'], self.data['routine']['week_target'])


if __name__ == '__main__':
    unittest.main()
