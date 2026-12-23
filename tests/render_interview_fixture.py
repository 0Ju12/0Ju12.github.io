"""Render only synthetic data for browser tests; never unseal personal content."""
import json
import shutil
import sys
from pathlib import Path
from jinja2 import Environment, FileSystemLoader
ROOT = Path(__file__).resolve().parents[1]
# 실행 계획: 실제 prep.yaml 의 계획(공개)을 그대로 쓰고, 진단 점수는 가짜 값만 씀
import yaml
PLAN = (yaml.safe_load((ROOT / 'data' / 'prep.yaml').read_text(encoding='utf-8')) or {}).get('plan') or {}
BASELINE = {'source': '검증용 진단', 'date': '2026-01-01', 'type': '검증형', 'first': '검증용 안내',
            'weak': [{'id': 'apply', 'name': '검증 지원 횟수', 'me': 1, 'cohort': 2, 'hired': 3, 'metric': 'apply'},
                     {'id': 'docrate', 'name': '검증 서류 합격률', 'me': 1, 'cohort': 2, 'hired': 3, 'metric': 'docrate'}],
            'watch': [{'name': '검증 준비 시간', 'me': 2, 'hired': 3, 'metric': 'hours'}],
            'strong': [{'name': '검증 강점', 'me': 4, 'cohort': 3, 'pct': '상위 1%'}]}
def render(target):
    target.mkdir(parents=True, exist_ok=True)
    app = {
        'name': '검증 사용자', 'roles': {'data': '데이터'}, 'cats': ['인성', '프로젝트', 'OPIc'],
        'questions': [{'id': 'q1', 'c': '인성', 'g': '기본', 'q': '프로젝트에서 배운 점은 무엇인가요?', 'a': '문제를 정의하고 결과를 검증했습니다.', 'kind': 'mine'}],
        'decks': [{'id': 'demo', 'title': '프로젝트 발표', 'kind': 'project', 'min': 3, 'slides': [{'t': 'title', 'h': '프로젝트', 'note': '발표 노트'}]}],
        'prep': {'goals': [], 'weekly': [{'id': 'hours', 'label': '취업 준비 시간', 'target': 10, 'unit': '시간'}], 'plan': PLAN, 'baseline': BASELINE, 'essays': [{'id':'essay:fixture','q':'실제 경험을 설명하세요','g':'직무 역량','n':700,'x':[],'draft':'자료 기반 초안입니다. [사실 확인]'}]},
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
