// Made-up analyses and counts for the 지도 tab and the card of one analysis: nobody's real record, no real video or repository.
export const FULL = `> 추정: 자막 없이 분석함(접근 제한)

## 한 줄 요약
검색이 놓친 번호와 숫자를 글자 그대로 한 번 더 찾아서 채우는 방법입니다. 두 결과를 합쳐 1.5배 더 찾는지 봅니다.

## 핵심 기술
1. **벡터 검색 (Vector Search)**: 뜻이 가까운 글을 찾습니다.
   - **출처:** 만든 예시
2. **글자 그대로 찾기**: 번호와 숫자를 찾습니다.
3. **마크다운 문서**: 문서를 글로 바꿉니다.

\`\`\`neo-visual
{"type":"flow","title":"두 가지로 찾아 합치는 순서","items":["질문 받기","뜻으로 찾기","글자로 찾기","결과 합치기","근거와 함께 답하기"]}
\`\`\`

## 관련도 점수
관련도 점수: 4/5

| 저장소 | 적합도 | 이유 |
|---|---|---|
| data-projects | 5/5 | 바로 시험할 문서가 있습니다. |
| personal-assistant | 보통 | 기억 찾기에 쓸 수 있습니다. |
| 0Ju12.github.io | 404 응답, 확인 못 함 | 열지 못했습니다. |

## 실험 제안
| 항목 | 내용 |
|---|---|
| 목표 | 놓친 번호를 찾습니다. |
| 예상 소요 시간 | 직접 작업할 때 약 5~7시간(문항 1.5, 코드 3)입니다. |

\`\`\`neo-visual
{"type":"kpi","title":"성공 기준 (목표치)","items":[["번호 질문 정답","30개 중 27개"],["답 시간","1초 이하"]]}
\`\`\`

## 주의점
- **비용:** 임베딩은 무료 모델로 충분합니다. 유료 모델은 쓰지 않습니다.
- **보안:** 개인정보가 든 문서는 넣지 않습니다.
- **난이도:** 두 결과의 점수를 맞추는 일이 어렵습니다.
- **구분할 점:** 영상의 숫자는 영상 쪽 주장입니다.
`;
export const OLD = "옛 형식의 짧은 보고서입니다.\n\n요약만 있고 제목이 없습니다.";
export const MAP = {"v": 1, "videos": {"n": 48, "sure": 7, "grouped": 41}, "repos": {"n": 50, "day": "2026-12-20"}, "topics": [
  {"name": "MCP", "videos": 11, "sure": 2, "repos": 8, "score": 3.1, "items": [{"title": "도구를 잇는 규칙을 예시로 설명하는 영상", "channel": "예시 채널", "score": 4, "job": 38, "video": "", "sure": false}, {"title": "아주 긴 제목이 두 줄로 넘어가도 단추와 겹치지 않아야 하는 예시 영상", "channel": "예시 채널", "score": 3, "job": 37, "video": "", "sure": true}], "names": ["example/tool-server", "example/tool-list"]},
  {"name": "에이전트 스킬", "videos": 9, "sure": 0, "repos": 14, "score": 3.4, "items": [{"title": "작업 설명서를 만드는 예시 영상", "channel": "예시 채널", "score": 4, "job": null, "video": "", "sure": false}], "names": ["example/skills"]},
  {"name": "Claude Code", "videos": 6, "sure": 1, "repos": 12, "score": 3.2, "items": [{"title": "터미널에서 일하는 예시 영상", "channel": "예시 채널", "score": 3, "job": null, "video": "", "sure": false}], "names": ["example/terminal-helper"]},
  {"name": "RAG·검색", "videos": 5, "sure": 5, "repos": 3, "score": 4.0, "items": [{"title": "문서를 찾는 예시 영상", "channel": "예시 채널", "score": 4, "job": 38, "video": "", "sure": true}], "names": []},
  {"name": "AI 영상 만들기", "videos": 14, "sure": 0, "repos": 2, "score": 2.6, "items": [{"title": "글로 영상을 만드는 예시", "channel": "예시 채널", "score": 3, "job": null, "video": "", "sure": false}], "names": []},
  {"name": "코드로 만든 영상·3D", "videos": 15, "sure": 1, "repos": 1, "score": 2.9, "items": [{"title": "코드로 입체 그림을 그리는 예시", "channel": "예시 채널", "score": 3, "job": null, "video": "", "sure": false}], "names": []},
  {"name": "스스로 검수하기", "videos": 8, "sure": 1, "repos": 2, "score": 3.0, "items": [{"title": "결과를 스스로 살피는 예시", "channel": "예시 채널", "score": 3, "job": null, "video": "", "sure": false}], "names": []},
  {"name": "비용·모델 나눠 쓰기", "videos": 4, "sure": 0, "repos": 6, "score": null, "items": [], "names": []},
  {"name": "권한·보안", "videos": 4, "sure": 0, "repos": 3, "score": 3.0, "items": [], "names": []},
  {"name": "음성·더빙", "videos": 3, "sure": 0, "repos": 0, "score": 2.0, "items": [], "names": []},
  {"name": "기억·지식 저장", "videos": 2, "sure": 0, "repos": 7, "score": 3.5, "items": [], "names": []},
  {"name": "데이터·SQL", "videos": 1, "sure": 1, "repos": 4, "score": 4.0, "items": [], "names": []},
  {"name": "에이전트끼리 협업", "videos": 0, "sure": 0, "repos": 9, "score": null, "items": [], "names": ["example/team"]}], "links": [[0, 1, 2], [0, 4, 4], [0, 5, 3], [1, 2, 3], [1, 6, 2], [2, 5, 2], [4, 5, 6], [5, 6, 4], [1, 3, 1], [6, 7, 2], [2, 8, 2], [3, 10, 2]]};
export const FIRST = { v: 1, videos: { n: 2, sure: 0, grouped: 1 }, repos: { n: 0, day: '' }, topics: [{ name: 'MCP', videos: 1, sure: 0, repos: 0, score: 3, items: [{ title: '첫 예시 영상', channel: '예시 채널', score: 3, job: null, video: '', sure: false }], names: [] }], links: [] };
