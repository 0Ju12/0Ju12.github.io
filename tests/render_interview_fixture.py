"""Render only synthetic data for browser tests; never unseal personal content."""
import json
import shutil
import sys
from pathlib import Path
from jinja2 import Environment, FileSystemLoader
import yaml
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import interview
def render(target):
    target.mkdir(parents=True, exist_ok=True)
    app = {
        'name': '검증 사용자', 'roles': {'data': '데이터'}, 'cats': ['인성', '프로젝트', 'OPIc'],
        'questions': [{'id': 'q1', 'c': '인성', 'g': '기본', 'q': '프로젝트에서 배운 점은 무엇인가요?', 'a': '문제를 정의하고 결과를 검증했습니다.', 'kind': 'mine'}],
        'decks': [{'id': 'demo', 'title': '프로젝트 발표', 'kind': 'project', 'min': 3, 'slides': [{'t': 'title', 'h': '프로젝트', 'note': '발표 노트'}]}],
        'prep': {'goals': [], 'weekly': [{'id': 'cs', 'label': 'CS 기초 개념', 'target': 5, 'unit': '개', 'auto': 'CS 루틴에서 새 개념을 끝내면 +1'}], 'essays': [{'id':'essay:fixture','q':'실제 경험을 설명하세요','g':'직무 역량','n':700,'x':[],'draft':'자료 기반 초안입니다. [사실 확인]'}]},
        # CS 기초 루틴 개념 카드는 공개해도 되는 일반 지식이라 실제 파일을 그대로 씀
        'cs': yaml.safe_load((ROOT / 'data' / 'cs_routine.yaml').read_text(encoding='utf-8')),
        # 심화 면접: 사실과 그림은 공개 자료 그대로, 답변 예시와 꼬리 질문은 만든 자료
        'deep': interview.deep([{'id': 'dp-split', 'say': '검증용 답변 예시입니다.', 'tail': [{'q': '검증용 꼬리 질문 하나?', 'a': '검증용 답 하나.'}, {'q': '검증용 꼬리 질문 둘?', 'a': '검증용 답 둘.'}]}]),
        'metadata': {'version': 'fixture-v1', 'built_at': '2026-11-16T00:00:00+00:00', 'sources': [{'name': '공채 정보', 'path': 'data/recruit.yaml', 'updated': '2026-11-01', 'description': '검증용 자료'}]},
    }
    env = Environment(loader=FileSystemLoader(ROOT / 'templates'))
    (target / 'index.html').write_text(env.get_template('interview.html.j2').render(app=app, profile={'name': '검증 사용자'}), encoding='utf-8')
    lab = target / 'lab'
    lab.mkdir(exist_ok=True)
    for asset in (ROOT / 'content/study_lab').iterdir():
        if asset.is_file(): shutil.copy2(asset, lab / asset.name)
    (lab / 'index.html').write_text(env.get_template('study_lab.html.j2').render(), encoding='utf-8')
    (target / 'version.json').write_text(json.dumps({'version': 'fixture-v1'}), encoding='utf-8')
if __name__ == '__main__':
    render(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'work' / 'interview-fixture')
