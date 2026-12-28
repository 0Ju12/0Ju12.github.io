// Made-up records in the shape phone_bridge.py, phone_desk.py and career_briefing.py write. Nothing here is anyone's real data.
import { FIRST, FULL, MAP, OLD } from './neo-insight-sample.mjs';
const iso = ms => new Date(ms).toISOString().replace('.000Z', '+00:00');
export function records(now = Date.now(), { on = true, seen = 40, lab = 'idle', files = false, alerts = true, plans = false, asks = '' } = {}) {
  const at = min => iso(Math.floor((now - min * 60000) / 1000) * 1000), db = min => at(min).slice(0, 19).replace('T', ' ');
  const kst = min => new Date(now - min * 60000 + 9 * 3600e3).toISOString().slice(0, 10), later = d => kst(-d * 1440);
  const today = kst(0), sha = 'a'.repeat(40);
  const job = (id, task, status, state, min, mode = 'debate', detail = true) => ({ id, task, status, state, created: db(min), mode, number: id === 41 ? 2 : 1, quota_retry_at: null, route_reason: mode === 'codex' ? '간단한 답변은 한 모델로 먼저 처리해요.' : '', detail });
  const jobs = [job(43, '발전량 예측 결과를 표로 정리하고 틀린 곳 찾기', 'Claude 초안 작성', 'running', 6), job(42, '면접에서 받을 만한 SQL 질문 열 개', '대기', 'queued', 9, 'codex'), job(41, '이번 주 배운 것 요약', '완료', 'done', 190, 'pair'), job(40, '[GitHub 순위] 시험 계획: sample-lab/tiny-etl', '중단', 'failed', 900, 'claude'), job(39, '데이터 파이프라인 재실행 설계', '완료', 'done', 3000)];
  if (lab === 'busy') jobs.push(job(38, '[AI 기술 레이더] 예시 채널 새 영상 분석', '완료', 'done', 3100, 'radar-pair'), job(37, '[AI 기술 레이더] 옛 형식 분석', '완료', 'done', 9100, 'radar-pair'));
  const post = (i, more = {}) => ({ co: '예시회사 ' + i, title: '데이터 엔지니어', url: 'https://jobs.example.com/' + i, end: later(3 * i), new: i < 3, score: 90 - i * 7, matched: ['Python', 'SQL'], missing: ['Spark'], verification: i % 3 ? 'confirmed' : 'salary_unknown', salary_label: i % 3 ? '예시 연봉 조건' : '', checked_at: at(240), deadline_label: later(3 * i) + ' 18:00', evidence_url: 'https://jobs.example.com/' + i, deadline_at: '', salary_evidence_url: 'https://jobs.example.com/' + i, salary_min_krw: i % 3 ? 10000000 : null, preferred_salary: i === 1, salary_basis: i % 3 ? 'fixed_annual' : '', salary_caveat: '', location: '예시시', employment: '정규직', ...more });
  const flow = Array.from({ length: 7 }, (_, i) => ({ day: kst((6 - i) * 1440), found: i * 2, done: i > 3 ? 1 : 0 }));
  const source = (id, name, ok) => ({ fresh: ok, label: ok ? '최근 전체 성공' : '부분 수집', last_attempt: at(180), last_success: ok ? at(180) : null, name, retry_at: null, source: id });
  const state = {
    v: 1, capabilities: { auto_route: true, quota_wait: true, ...(files ? { files: true } : {}) },
    home: { today, upcoming: [{ name: '예시전력', role: '데이터 엔지니어', due: later(2), stage: '서류' }, { name: '샘플에너지', role: '분석', due: later(9), stage: '지원 예정' }], week: 6, due: 3, goals: ['상반기 데이터 엔지니어 입사'], events: [{ title: '모의 면접 모임', day: later(1), time: '19:00' }], open: 2,
      daily_briefing: { v: 1, day: today, due: 0, career: { status: 'current', confirmed: 4, fallback: 0, generated_at: at(240), items: [], salary_unknown: 2, urgent: 1, preferred: 1, untracked: 5, negotiable: 0, read_state: 'not_tracked' },
        research: { created_at: null, day: null, items: [], queue: { new_24h: 3, pending: 5, ready: 0, updated: at(12) }, schedule_enabled: false, sources: [source('github', 'GitHub', false), source('youtube', 'YouTube', true), source('inbox', '실험 후보함', true)], status: 'not_enabled' },
        work: { active: 2, next: null, practice_due: 3, queued: 1, running: 1, urgent: 1, waiting_quota: 0 } } },
    applications: [{ name: '예시전력', role: '데이터 엔지니어', stage: '서류', due: later(2) }, { name: '샘플에너지', role: '분석', stage: '지원 예정', due: later(9) }, { name: '견본데이터', role: '플랫폼', stage: '면접', due: '' }],
    jobs, requests: [{ id: 'req-00000001', job: 41, error: '', stamp: db(190) }, { id: 'req-00000002', job: null, error: '요청 형식을 읽지 못했어요.', stamp: db(400) }],
    notes: { open: [{ day: today, time: '09:10', text: '포트폴리오 그림 순서 바꾸기' }, { day: kst(1440), time: '22:41', text: '윈도우 함수로 누적 합계 다시 써 보기' }], done: [{ day: kst(2880), time: '08:00', text: '자격증 일정 확인' }] },
    pc: { id: 'pc-1', on, seen: iso(now - seen * 1000) },
  };
  if (alerts) {                                                               // what due_alerts.py adds; the key is made up for this test
    const link = i => 'https://jobs.example.com/apply/' + i, ring = d => `${later(d)}T09:00:00+09:00`;
    state.capabilities.due_alerts = true;
    state.alerts = { key: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', phones: [], last: '' };
    state.home.upcoming.forEach((a, i) => { a.time = i ? '' : '18:00'; });
    state.applications = [
      { name: '예시전력', role: '데이터 엔지니어', stage: '준비 중', due: later(2), time: '18:00', draft: 'https://claude.ai/artifact/MadeUpAddress1', memo: '일찍 닫힐 수 있어요', link: link(1), id: 'a1'.padEnd(16, '0'), sent: false, alert: ring(1) },
      { name: '샘플에너지', role: '분석', stage: '준비 중', due: later(9), time: '', draft: '', memo: '', link: link(2), id: 'a2'.padEnd(16, '0'), sent: false, alert: ring(2) },
      { name: '견본데이터', role: '플랫폼', stage: '면접', due: '', time: '', draft: '', memo: '', link: '', id: 'a3'.padEnd(16, '0'), sent: false, alert: '' }];
  }
  const video = (i, field, fresh) => ({ title: ['새 모델로 데이터 파이프라인을 만들어 봤습니다', '에이전트가 스스로 시험을 짜는 방법', '검색 품질을 숫자로 재는 법', '화면을 코드로 그리는 도구 비교', '작은 모델을 내 컴퓨터에서 돌리기'][i % 5] + (i > 4 ? ' ' + i : ''), channel: '예시 채널 ' + (i % 4 + 1), field, day: kst(i * 900), score: fresh ? null : 3 + i % 3, summary: fresh ? '' : '영상에서 보여 준 방법과 직접 확인할 점을 정리했어요.', tech: fresh ? [] : ['MCP'], job: i === 0 ? 41 : null, url: 'https://www.youtube.com/watch?v=' + String(i).padStart(11, 'a'), ...(fresh ? { fresh: true } : {}) });
  const fields = ['데이터·분석', 'MCP·에이전트', '영상·이미지 생성', 'RAG·검색', '코딩 자동화'];
  const repo = (i, more = {}) => ({ name: ['sample-lab/tiny-etl', 'made-up/agent-notes', 'example-org/very-long-repository-name-for-wrapping', 'demo/plot-kit', 'sandbox/query-lens'][i % 5] + (i > 4 ? '-' + i : ''), text: '연습용으로 지어낸 저장소 설명이에요. 실제 저장소가 아니에요.', language: ['Python', 'TypeScript', 'Rust'][i % 3], stars: 12000 - i * 700, gain: 640 - i * 41, move: [2, 0, 'NEW', -1, 1][i % 5], check: i === 3, ...more });
  const cand = (i, src) => ({ source: src, title: src === 'GitHub' ? repo(i).name : video(i, '').title, summary: '연습용 후보 설명이에요.', stamp: today, url: src === 'GitHub' ? 'https://github.com/' + repo(i).name : video(i, '').url, evidence: ['순위 스냅샷 ' + today, '별 8,000개'], why: ['관심 주제: python'], risks: ['라이선스는 원문 확인 전'], hypothesis: '같은 요청을 두 번 보내도 작업이 하나만 생기는지 비교', validation: '생성된 작업 수와 복구 결과를 비교', environment: 'Python · 비밀키 없는 격리 환경', review: { label: '새 후보', active: true, changed: false, lab: null }, recommendation: { label: '추천 대상', priority_count: 0, status: 'eligible' } });
  const outcomes = [{ source: 'GitHub', title: 'sample-lab/tiny-etl', url: 'https://github.com/sample-lab/tiny-etl', phase_label: '계획', state: 'failed', state_label: '중단/실패', created: at(900), finished: at(899) }];
  const ran = (i, more) => ({ source: i % 2 ? 'YouTube' : 'GitHub', title: i % 2 ? video(i, '').title : repo(i).name, url: i % 2 ? video(i, '').url : 'https://github.com/' + repo(i).name, phase_label: '실험', state: 'done', state_label: '업무 완료', created: at(300 * i + 60), finished: at(300 * i + 20), test_label: '테스트 통과 기록', test_evidence: '실행 체크포인트', criterion_status: '개별 성공 기준 미검토', pr: 'https://github.com/0Ju12/ai-lab/pull/' + i, ...more });
  if (lab === 'busy') outcomes.unshift(ran(1, { state: 'running', state_label: '진행 중', finished: null, test_label: '테스트 기록 미확인', pr: null }), ran(2, { state: 'queued', state_label: '대기', finished: null, test_label: '테스트 기록 미확인', pr: null }), ran(3, {}), ran(4, { test_label: '테스트 실패 기록' }), ran(5, { test_label: '테스트 실행 안 함' }));
  const desk = {
    v: 1,
    radar: { items: Array.from({ length: 16 }, (_, i) => video(i, fields[i % 5], lab !== 'busy' || i > 2)), kpi: { channels: 35, found: 145, analysed: lab === 'busy' ? 3 : 0, experiments: lab === 'busy' ? 5 : 0, prs: lab === 'busy' ? 3 : 0 }, flow, checked: at(240) },
    github: { day: today, lines: [], today: Array.from({ length: 12 }, (_, i) => repo(i)), week: Array.from({ length: 8 }, (_, i) => repo(i + 2)), new: [], languages: [['Python', 4403], ['TypeScript', 2285], ['Rust', 900]], mine: ['sample-lab/tiny-etl'] },
    research: { updated: at(12), count: 8, stats: { active: 8, hold: 0, lab: 0, new: 8, new_24h: 3, ready: 0, saved: 0, skipped: 0 }, recommendations: { by_source: {}, eligible: 5, excluded: 3 }, outcomes, items: [0, 1, 2, 3, 4].map(i => cand(i, i % 2 ? 'YouTube' : 'GitHub')) },
    prep: { calendar: { [today]: { due: [], jobs: 3, posts: 0, practice: 4 }, [later(2)]: { due: ['예시전력'], jobs: 0, posts: 1, practice: 0 } }, picks: [{ q: '정규화를 왜 하나요?', why: '틀린 적 있음', c: '전문지식' }], weakness: [{ c: '프로젝트', due: 2, rate: .4, solid: 12, total: 40, tried: 20 }, { c: '전문지식', due: 0, rate: 0, solid: 0, total: 96, tried: 0 }], goals: ['상반기 데이터 엔지니어 입사'], posts: [1, 2, 3, 4].map(i => post(i)) },
    skills: Array.from({ length: 6 }, (_, i) => ({ name: '저장한 스킬 ' + (i + 1), task: '연습 상황을 하나 정하고 답을 만든 뒤 확인할 질문을 남겨 주세요.', mode: 'codex', web: false, routine: i ? null : { label: '매일 08:00', enabled: true, next_run: at(-600) } })),
  };
  if (lab !== 'old') { desk.lab = labRecord(at, lab); desk.usage = usageRecord(now); desk.collect = collectRecord(kst, at, lab); desk.insight = lab === 'busy' ? MAP : FIRST; }
  const search = { v: 1, all: true, items: [{ k: '업무', id: 41, t: '이번 주 배운 것 요약', x: '윈도우 함수와 누적 합계를 다시 정리했어요.', d: today }, { k: '위키', id: 'w1', t: '재실행해도 안전한 적재', x: '같은 날짜를 두 번 넣어도 결과가 같아야 해요.', d: kst(1440 * 40) }, { k: '메모', id: 'n1', t: '포트폴리오 그림 순서', x: '관제실 다음에 연구를 둔다.', d: today }] };
  const career = { v: 1, generated_at: at(240), policy: { min_annual_krw: 9000000, preferred_annual_krw: 10000000 }, postings: [1, 2, 3, 4, 5].map(i => ({ ...post(i), id: String(i), status: 'open', eligible: true, salary_basis: i === 3 ? 'unknown' : 'fixed_annual', salary_min_krw: 10000000 })) };
  const results = Object.fromEntries(jobs.map(j => [j.id, { ...j, task: j.task + '\n표와 근거를 함께 보여 주세요.', cut: false, result: j.state === 'done' ? '## 결론\n재실행해도 **중복이 생기지 않게** 하려면 키를 먼저 정해요.\n\n- 날짜별로 지우고 다시 넣기\n- 키로 덮어쓰기\n\n```\nmerge into t using s on t.id = s.id when matched then update set v = s.v when not matched then insert values (s.id, s.v)\n```' : '' }]));
  if (files) results[41] = { ...results[41], parent_ok: true, files: [
    { id: 7, kind: 'pptx', name: '이번 주 배운 것.pptx', size: 84210, outline: ['같은 자료를 두 번 넣어도 줄 수는 그대로였습니다', '세 숫자로 보는 한 주', '자료가 점수가 되기까지'] },
    { id: 8, kind: 'xlsx', name: '공부 시간.xlsx', size: 9530, outline: ['공부 시간 (7줄)'] }] };
  if (results[38]) { results[38].result = FULL; results[38].task = '[AI 기술 레이더] 예시 채널 새 영상 분석\n영상: 도구를 잇는 규칙을 예시로 설명하는 영상'; results[37].result = OLD; }
  if (plans) { state.capabilities = { ...state.capabilities, later: true }; state.later = { phones: 0, rings: [{ id: 5, text: '예시전력 서류 내기', due: at(12), late: false }], items: [
    { id: 'later-1800000000001-aaaa0001', kind: 'work', text: '어제 배운 것으로 복습 질문 세 개 내 줘', repeat: 'weekly', days: [0, 1, 2, 3, 4], date: '', hhmm: '08:00', next: at(-900), mode: 'claude', web: false, job: 41 },
    { id: 'later-1800000000002-aaaa0002', kind: 'tell', text: '스터디 자료 챙기기', repeat: '', days: [], date: later(2), hhmm: '18:30', next: at(-3000), mode: '', web: false, job: null }] }; }
  if (asks) {                                                                 // what ask_first.py adds: 'guess' goes on by itself, 'wait' does not
    state.capabilities = { ...state.capabilities, ask_first: true }; jobs.find(j => j.id === 42).asking = true;
    state.asks = { used: { asked: 3, calls: 2, tokens: 5400 }, open: [asks === 'guess' ? { job: 42, task: '면접에서 받을 만한 SQL 질문 열 개', question: '어느 자리의 면접인가요?', options: ['데이터 엔지니어', '데이터 분석가', '백엔드 개발자'], assume: '데이터 엔지니어', until: at(-52), guess: true }
      : { job: 42, task: '이거 정리해 줘', question: '어떤 걸 정리할까요?', options: ['이번 주 배운 것 요약', '예시 발전량 표 만들기'], assume: '', until: '', guess: false }] };
  }
  return { state, desk, search, career, results, waiting: [], handed: { 'hw-20260101-sample-request': { v: 1, id: 'hw-20260101-sample-request', title: '공고 요약을 표로 정리', text: '이번 주 공고를 표로 정리해 주세요.\n마감이 가까운 순서로요.', mode: 'auto', web: false } } };
}
function usageRecord(now) {
  const s = now / 1000, a = windows => [{ name: '', at: s - 120, error: '', windows }];
  return [{ id: 'codex', name: 'ChatGPT', accounts: a([{ label: '5시간', used: 62, resets_at: s + 5400 }, { label: '주간', used: 18.4, resets_at: s + 300000 }]) },
    { id: 'claude', name: 'Claude', accounts: a([{ label: '5시간', used: 93, resets_at: s + 2400 }, { label: '주간', used: 75, resets_at: s + 200000 }]) }];
}
// What lab_reports.py sends: one that ran, one the owner merged, one whose test could not run.
function labReportRecords() {
  const base = { source: 'GitHub', url: 'https://github.com/sample-lab/tiny-etl', verdict: '', about: '표에서 빠진 값을 찾는 작은 도구를 예제 표에 써 봤어요.', question: '규칙 몇 개면 빠진 값을 모두 찾는지', measures: [], facts: [], told: [], limits: [], apply: '', guess: '', why_not: '', pr: '', learned: true };
  return [
    { ...base, id: '2026-12-27-gh-tiny-etl', title: '빠진 값을 찾는 도구 시험', day: '2026-12-27', result: 'pass', verdict: '채택', conclusion: '만든 코드가 시험을 통과했어요. 잰 값: 검출률 9/10건, 오탐 1건.', measures: [['검출률', '9/10건'], ['오탐', '1건']], facts: [['확인', '시험을 내 파일과 떼어 놓은 공간에서 돌렸고, 7개가 모두 통과했어요.']], told: ['규칙을 늘리면 더 찾을 수 있다고 봅니다.'], limits: ['날짜 형식이 섞인 표는 아직 보지 않았어요.'], apply: '연습용 적재 점검', pr: 'https://github.com/sample-lab/lab/pull/7' },
    { ...base, id: '2026-12-20-merged-sample', title: '병합한 연습 실험', day: '2026-12-20', result: 'merged', verdict: '보류', conclusion: '더 확인한 뒤에 쓸지 정하기로 했어요.', facts: [['기록', '같은 입력이면 늘 같은 그림이 나와요.']] },
    { ...base, id: '2026-12-19-not-run', title: '시험을 돌리지 못한 연습 실험', day: '2026-12-19', result: 'skip', conclusion: '코드는 만들었지만 시험을 돌리지 못했어요. 되는지는 아직 몰라요.', why_not: '시험을 돌리지 못해서 배울 결과가 없어요.', learned: false },
  ];
}
function labRecord(at, lab) {
  return lab === 'busy'
    ? { v: 1, auto: { on: true, min_score: 4 }, needs: [], collect: [{ id: 'youtube', name: 'YouTube', ok: true, last: at(240), next: at(-60), paused: false }, { id: 'github', name: 'GitHub', ok: true, last: at(180), next: at(-1260), paused: false }], totals: { analysed: 3, experiments: 5 }, reports: labReportRecords() }
    : { v: 1, auto: { on: false, min_score: 0 }, needs: ['models', 'git', 'sandbox'], collect: [{ id: 'youtube', name: 'YouTube', ok: true, last: at(240), next: at(-60), paused: false }, { id: 'github', name: 'GitHub', ok: false, last: at(180), next: at(-1260), paused: false }], totals: { analysed: 0, experiments: 0 } };
}
function collectRecord(kst, at, lab) {
  const days = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [kst(i * 1440), i < 14 ? 5 : 2]));
  return { youtube: { choice: lab === 'busy' ? { days: 30 } : null, label: lab === 'busy' ? '최근 1개월' : '', from: kst(29 * 1440), to: kst(0), waiting: 70, days },
    github: { choice: { days: 7 }, label: '최근 1주', from: kst(6 * 1440), to: kst(0), next: at(-1260) } };
}
