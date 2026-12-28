import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import base64
import gzip
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
import interview
import study
from jinja2 import Environment, FileSystemLoader

class InterviewBuildTest(unittest.TestCase):
    def build(self, box, secret):
        env = Environment(loader=FileSystemLoader(ROOT / 'templates'))
        data = {'profile': {'name': '검증 사용자', 'headline': '검증용', 'name_en': 'Fixture'}, 'activities': []}
        pair = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        pub = box.parent / 'pub.pem'
        pub.write_bytes(pair.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo))
        with patch.object(study, 'BOX', box), patch.object(study, 'NEO_KEY', pub), patch.object(study, 'MARKS', {}), patch.object(study, 'LOCKER', study.Locker(secret)), \
                patch.object(interview, '_private', return_value=[]), patch.object(interview, '_private_questions', return_value=[]), patch.object(interview, '_bank_questions', return_value=[]):
            return interview.build(env, data), pair

    def test_only_neo_can_open_what_is_published(self):
        with tempfile.TemporaryDirectory() as tmp:
            box = Path(tmp) / 'box'
            result, pair = self.build(box, 'fixture-only')
            listed = json.loads((box / 'edition.json').read_text())
            self.assertEqual(set(listed), {'version', 'built_at', 'wrap', 'files'})
            self.assertEqual(set(listed['files']), {'index.html'})
            raw = (box / 'index.html.json').read_text()
            for secret in ('자료 갱신 상태', '검증 사용자', 'fixture-only', listed['version']):
                self.assertNotIn(secret, raw)
            sha = hashes.SHA256()
            key = pair.decrypt(base64.b64decode(listed['wrap']), padding.OAEP(mgf=padding.MGF1(sha), algorithm=sha, label=None))
            sealed = json.loads(raw)
            html = gzip.decompress(AESGCM(key).decrypt(base64.b64decode(sealed['iv']), base64.b64decode(sealed['ct']), None)).decode()
            self.assertIn(listed['version'], html)
            self.assertIn('자료 갱신 상태', html)
            self.assertGreater(result['questions'], 0)

    def test_a_build_without_the_secret_publishes_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            result, _ = self.build(Path(tmp) / 'box', None)
            self.assertIsNone(result)
            self.assertFalse((Path(tmp) / 'box').exists())

class PersonalDraftTest(unittest.TestCase):
    def test_personal_drafts_keep_stable_id_and_source_metadata(self):
        row = {"id": "draft:fixture", "q": "검증 질문", "a": "검증용 답변", "c": "인성", "sources": [{"title": "검증", "url": "https://example.com"}]}
        with patch.object(interview, '_private', side_effect=lambda name, path: [row] if name == 'interview_drafts.json' else []), patch.object(interview, '_prep', return_value={}):
            result = interview.questions({"activities": []}, [])
            self.assertEqual(len(result), 1)
            self.assertEqual(result[0]['id'], 'draft:fixture')
            self.assertEqual(result[0]['kind'], 'draft')
            self.assertEqual(result[0]['target_seconds'], 60)
            self.assertEqual(result[0]['sources'], row['sources'])

    def test_draft_fills_empty_note_question_in_place(self):
        notes = [{"id": "q16", "group": "포트폴리오 기술 질문 (Claude 추가)", "title": "빈 질문", "versions": []},
                 {"id": "q01", "group": "인성 질문(강사님)", "title": "답한 질문", "versions": [{"text": "내 답"}]}]
        drafts = [{"for": "q16", "q": "빈 질문", "a": "초안 답변", "verify": "확인"},
                  {"for": "q01", "q": "답한 질문", "a": "덮어쓰면 안 됨"}]
        with patch.object(interview, '_private_questions', return_value=notes), \
             patch.object(interview, '_private', side_effect=lambda name, path: drafts if name == 'interview_drafts.json' else []), \
             patch.object(interview, '_prep', return_value={}):
            result = {q['id']: q for q in interview.questions({"activities": []}, [])}
        self.assertEqual(result['n:q16']['a'], '초안 답변')
        self.assertEqual(result['n:q16']['kind'], 'draft')
        self.assertEqual(result['n:q16']['verify'], '확인')
        self.assertEqual(result['n:q01']['a'], '내 답')
        self.assertEqual(result['n:q01']['kind'], 'mine')
        self.assertEqual(sum(1 for q in result.values() if q['q'] == '빈 질문'), 1)

if __name__ == '__main__':
    unittest.main()

class CareerContentTest(unittest.TestCase):
    def test_essays_have_stable_ids_and_missing_facts_are_marked(self):
        from career_content import prepare_essays
        prep={'experiences':[], 'essays':[{'q':'우리 회사에 지원한 동기','g':'지원 동기'}, {'q':'갈등이 있었던 경험','g':'협업'}]}
        rows=prepare_essays(prep)
        self.assertIn('[회사명]', rows[0]['draft'])
        self.assertIn('[확인 필요',rows[1]['draft'])
        prep['essays'].reverse()
        self.assertEqual(rows[0]['id'],prepare_essays(prep)[1]['id'])
    def test_sealed_essay_drafts_override_public_drafts(self):
        import career_content
        prep={'experiences':[], 'essays':[{'q':'본인의 장점과 단점을 작성해 주십시오.','g':'가치관'}, {'q':'우리 회사에 지원한 동기','g':'지원 동기'}]}
        with patch.object(career_content, '_private_essays', return_value=[{'match':'장점과 단점','draft':'잠근 초안'}]):
            rows=career_content.prepare_essays(prep)
        self.assertEqual(rows[0]['draft'],'잠근 초안')
        self.assertIn('[회사명]', rows[1]['draft'])
    def test_every_deck_has_five_to_ten_minutes_and_sourced_figures(self):
        import yaml
        from career_content import rebuild_decks
        data=yaml.safe_load((ROOT/'data/portfolio.yaml').read_text())
        data['case_notes']=yaml.safe_load((ROOT/'data/case_notes.yaml').read_text())
        variants=yaml.safe_load((ROOT/'data/resume_variants.yaml').read_text())
        rows=rebuild_decks(data,variants,interview._projects(data))
        self.assertEqual(len(rows),15)   # 직무별 4개 + 프로젝트 11개(한끼·어른 연습장·네오 포함, 관통 비공개)
        for deck in rows:
            self.assertTrue(300<=deck['estimated_seconds']<=600,deck['id'])
            figures=[s for s in deck['slides'] if s.get('img')]
            self.assertGreaterEqual(len(figures),3)
            self.assertGreaterEqual(len(deck['slides']),12)
            for figure in figures:
                self.assertTrue((ROOT/'docs/interview'/figure['img']).resolve().exists(),figure['img'])
                self.assertTrue(figure['credit'])
                self.assertTrue(figure['image_source'].startswith('https://'))
        self.assertIn('BERTScore',str(next(d for d in rows if d['id']=='posco-pospeak')))

class AuthoredCopyTest(unittest.TestCase):
    def test_all_current_essay_prompts_have_distinct_authored_copy(self):
        import yaml
        from career_content import prepare_essays
        prep=yaml.safe_load((ROOT/'data/prep.yaml').read_text())
        rows=prepare_essays(prep)
        self.assertEqual(len(rows),30)
        self.assertEqual(len({r['draft'] for r in rows}),30)
        self.assertTrue(all(len(r['draft'])>300 for r in rows))
        self.assertIn('BERTScore',next(r for r in rows if '실패를 경험' in r['q'])['draft'])
    def test_each_public_project_has_an_authored_storyboard(self):
        import yaml
        from career_copy import PROJECTS
        data=yaml.safe_load((ROOT/'data/portfolio.yaml').read_text())
        for group in data['activities']:
            for project in group.get('projects',[]):
                story=PROJECTS[project['id']]
                self.assertEqual(len(story),5)
                self.assertTrue(all(len(row[2])>80 for row in story))
