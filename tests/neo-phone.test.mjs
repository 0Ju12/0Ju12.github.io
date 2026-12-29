// 폰용 네오(docs/neo)의 규칙 점검: 접속 키 확인, 요청은 한 번만, PC 상태, 결과를 글자로만 보여 주기
import './neo-guide.test.mjs';
import './neo-insight.test.mjs';
import test from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = name => fs.readFileSync(new URL('../docs/neo/' + name, import.meta.url), 'utf8');
const core = await import('data:text/javascript;base64,' + Buffer.from(read('core.js')).toString('base64'));
const { hub, newRequest, pcStatus, requestList, dday, blocks, inline, evenMarks, doing, jobStatus, scope, month, dayLine, pipeline, moveText, newNote, noteView, find, marked, snippet, monthsOf } = core;
const reply = (status, body) => ({ ok: status < 300, status, json: async () => body });

test('no two parts of the page share an id', () => {
  // A repeated id once let the week's practice count overwrite the open practice tool.
  const ids = [...read('index.html').matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});

test('the page is public: only its own scripts, only the GitHub API, nothing private, not in search', () => {
  const html = read('index.html');
  assert.match(html, /connect-src 'self' https:\/\/api\.github\.com;/);
  assert.match(html, /script-src 'self';/);
  assert.match(html, /frame-src 'self';/);
  assert.match(html, /noindex,nofollow/);
  assert.doesNotMatch(html, /<script(?![^>]*src=)|\son\w+=|\sstyle=/);
  for (const f of ['index.html', 'app.js', 'core.js', 'look.js', 'dom.js', 'desk.js', 'notes.js', 'search.js', 'haewon.js', 'practice.js', 'prep-store.js', 'alerts.js', 'sw.js']) assert.doesNotMatch(read(f), /github_pat_[A-Za-z0-9]|innerHTML|insertAdjacentHTML/);
});

test('준비: every tool opens from NEO, odd addresses do not, and each menu name is a real screen', async () => {
  const src = read('practice.js').replace(/^import .*$/gm, '').split('\nconst COLORS')[0];     // the menu half; the rest needs a browser
  const { GROUPS, toolOf, groupOf } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
  const page = fs.readFileSync(new URL('../templates/interview.html.j2', import.meta.url), 'utf8');
  const nav = page.slice(page.indexOf('var SUBNAV='), page.indexOf('var GROUP_OF='));
  const real = new Set([...nav.matchAll(/\['([a-z-]+)','/g)].map(m => m[1])), mine = Object.values(GROUPS).flat().map(x => x[0]);
  assert.deepEqual([...real].filter(r => !mine.includes(r)), [], 'missing from NEO');
  assert.deepEqual(mine.filter(r => !real.has(r)), [], 'not a screen');
  assert.equal(new Set(mine).size, mine.length);
  assert.equal(toolOf('#prep/t/mock'), 'mock');
  assert.equal(toolOf('#prep/t/deep/dp-split'), 'deep/dp-split');
  for (const bad of ['#prep', '#prep/deadlines', '#prep/t/', '#prep/t/javascript:alert(1)', '#prep/t/../x', '#prep/t/a/"onload="x', '#home/t/mock']) assert.equal(toolOf(bad), '', bad);
  assert.deepEqual(groupOf('deep/dp-split'), { group: 'interview', base: 'deep' });
  assert.deepEqual(groupOf('deck/intro'), { group: 'interview', base: 'decks' });
  assert.deepEqual(groupOf('none'), { group: 'today', base: '' });
});

test('a key is accepted only for the private repository and with write access', async () => {
  const check = body => hub('k', async () => body).check();
  await check(reply(200, { private: true, permissions: { push: true } }));
  await assert.rejects(check(reply(200, { private: false, permissions: { push: true } })), /공개/);
  await assert.rejects(check(reply(200, { private: true, permissions: { push: false } })), /Read and write/);
  await assert.rejects(check(reply(401, {})), e => e.status === 401);
  await assert.rejects(hub('k', async () => { throw new TypeError('offline'); }).check(), /인터넷/);
});

test('a request goes out once, in the shape the PC accepts, and a repeat counts as arrived', async () => {
  const calls = [], request = newRequest('  한전 지원서 "다시" 봐줘\n둘째 줄 ', 'debate', 1);
  let status = 201;
  const gate = hub('k', async (url, init) => {
    calls.push([url, init]);
    return url.endsWith('/neo-data') ? reply(200, {private: true, permissions: {push: true}}) : reply(status, {});
  });
  await gate.send(request);
  status = 422; await gate.send(request);
  status = 500; await assert.rejects(gate.send(request));
  const writes = calls.filter(c => c[1].method === 'PUT');
  assert.equal(new Set(writes.map(c => c[0])).size, 1);
  assert.match(writes[0][0], /^https:\/\/api\.github\.com\/repos\/0Ju12\/neo-data\/contents\/requests\/[a-z0-9][a-z0-9-]{7,59}\.json$/);
  const sent = JSON.parse(Buffer.from(JSON.parse(writes[0][1].body).content, 'base64').toString('utf8'));
  assert.deepEqual(sent, { v: 1, id: request.id, task: '한전 지원서 "다시" 봐줘\n둘째 줄', mode: 'debate', web: true });
});

test('what 해원 left is shown as text, read once, and starts only as a normal request with its own number', async () => {
  const { handedItem, handedView } = core, id = 'hw-20261228-sql';
  const entry = { v: 1, id, title: ' SQL\n질문 ', text: '정리해 줘', repo: 'x/y' }, reads = [];
  const gate = hub('k', async url => {
    if (url.endsWith('/neo-data')) return reply(200, { private: true, permissions: { push: true } });
    if (url.endsWith('/contents/inbox?ref=haewon')) return reply(200, [{ type: 'file', name: id + '.json', sha: 'a', size: 90 }, { type: 'file', name: '../x.json', sha: 'b', size: 9 }]);
    reads.push(url); return reply(200, entry);
  });
  const items = await gate.handed();
  assert.deepEqual(items, [{ id, sha: 'a', title: 'SQL 질문', text: '정리해 줘', mode: 'auto', web: false }]);
  await gate.handed(new Map(items.map(x => [x.id, x])));
  assert.equal(reads.length, 1);
  for (const bad of [{ ...entry, id: 'hw-other' }, { ...entry, mode: 'project-dev' }, { ...entry, text: '' }, { ...entry, web: 1 }, null]) assert.equal(handedItem(id, 'a', bad), null);
  assert.equal(newRequest(items[0].text, 'debate', false, id).id, id);
  assert.equal(handedView(items, null, [], [])[0].sent, false);
  assert.equal(handedView(items, null, [id], [])[0].sent, true);
  assert.equal(handedView(items, { requests: [{ id, job: 3 }] }, [], [{ id }]).length, 0);
  assert.deepEqual(await hub('k', async url => url.endsWith('/neo-data') ? reply(200, { private: true, permissions: { push: true } }) : reply(404, {})).handed(), []);
});

test('a connected phone rechecks privacy before writing or reading records', async () => {
  const calls = [];
  let privateRepo = true;
  const gate = hub('fixture', async (url, opts) => {
    calls.push([url, opts.method]);
    return url.endsWith('/neo-data') ? reply(200, {private: privateRepo, permissions: {push: true}}) : reply(200, {});
  });
  await gate.check();
  await gate.state();
  privateRepo = false;
  calls.length = 0;
  for (const action of [() => gate.send(newRequest('private draft','auto',false)), gate.state,gate.waiting,gate.desk,gate.search,gate.handed,() => gate.job(1),gate.career]) {
    await assert.rejects(action(), e => e.status === 1);
  }
  assert.ok(calls.length > 0 && calls.every(([url,method]) => url.endsWith('/neo-data') && method === 'GET'));
});

test('a retired session cannot return late private data or start more requests', async () => {
  let active = true;
  let finish;
  let started;
  const waiting = new Promise(resolve => { started = resolve; });
  const calls = [];
  const gate = hub('fixture', async (url, opts) => {
    calls.push([url, opts.method]);
    if (url.endsWith('/neo-data')) return reply(200, {private: true, permissions: {push: true}});
    started();
    return new Promise(resolve => { finish = resolve; });
  }, () => active);
  const pending = gate.desk();
  await waiting;
  active = false;
  finish(reply(200, {research: {private: 'fixture'}}));
  await assert.rejects(pending, e => e.status === 2);
  const count = calls.length;
  await assert.rejects(gate.send(newRequest('draft','auto',false)), e => e.status === 2);
  assert.equal(calls.length, count);
});

test('disconnect during response JSON decoding also rejects stale data', async () => {
  let active = true, finish, start;
  const waiting = new Promise(resolve => { start = resolve; });
  const gate = hub('fixture', async url => url.endsWith('/neo-data')
    ? reply(200, {private: true, permissions: {push: true}})
    : {ok:true,status:200,json:() => new Promise(resolve => { finish=resolve; start(); })}, () => active);
  const pending = gate.state();
  await waiting;
  active = false;
  finish({pc:{on:true}});
  await assert.rejects(pending, e => e.status === 2);
});

test('a job address cannot reach another file', async () => {
  const gate = hub('k', async () => assert.fail('no call'));
  assert.equal(await gate.job('../../x'), null);
});

test('the PC is on, off since its last sign, or never connected', () => {
  const now = Date.parse('2026-12-24T03:00:00Z'), pc = (on, seen) => ({ pc: { on, seen } });
  assert.equal(pcStatus(pc(true, '2026-12-24T02:55:00+00:00'), now).on, true);
  assert.match(pcStatus(pc(true, '2026-12-24T02:40:00+00:00'), now).text, /소식 없음 · .+부터/);
  assert.equal(pcStatus(pc(false, '2026-12-24T02:59:00+00:00'), now).on, false);
  assert.match(pcStatus(null, now).text, /아직/);
});

test("NEO's look follows the PC: off, taking a request, working with the named models, idle", () => {
  const now = Date.parse('2026-12-24T03:00:00Z'), pc = { on: true, seen: '2026-12-24T02:59:00Z' };
  const job = status => ({ pc, jobs: [{ id: 1, status }] });
  assert.equal(doing(null, [], now).phase, 'offline');
  assert.match(doing({ pc: { ...pc, on: false }, jobs: [{ id: 1, status: 'Claude 검토 1/2' }] }, ['a'], now).line, /1개가 PC를/);
  assert.deepEqual(doing(job('하위 작업 동시 진행 · ChatGPT, Gemini (1/3)'), [], now).lit, [0, 2]);
  assert.equal(doing(job('완료'), ['a'], now).phase, 'thinking');
  assert.equal(doing({ ...job('완료'), requests: [{ id: 'a', job: 1 }] }, ['a'], now).phase, 'idle');
});

test('each request shows where it stands', () => {
  const state = { requests: [{ id: 'b', job: 7 }, { id: 'c', error: '너무 길어요' }], jobs: [{ id: 7, task: '요약', status: '완료', detail: true }] };
  const rows = requestList(state, ['a', 'b'], [{ id: 'a', title: '새 일' }, { id: 'b', title: '요약' }]);
  assert.deepEqual(rows.map(r => r.id), ['a', 'b', 'c']);
  assert.match(rows[0].text, /꺼져 있으면 켤 때/);
  assert.deepEqual([rows[1].text, rows[1].job], ['완료', 7]);
  assert.equal(rows[2].text, '너무 길어요');
});

test('results are text pieces; only https links open', () => {
  assert.deepEqual(blocks('## 결론\n가 <b>나</b>\n다\n\n- 하나\n- 둘\n```\n<script>\n```').map(b => b.kind), ['h', 'p', 'ul', 'pre']);
  const drawn = blocks('```neo-visual\n{"type":"kpi","title":"요약","items":[["영상","2개"]]}\n```\n| 항목 | 값 |\n|---|---|\n| 가 \\| 나 | **3** |\n3. 셋\n4. 넷\n- 점');
  assert.deepEqual(drawn, [{ kind: 'kpi', title: '요약', items: [['영상', '2개']] }, { kind: 'table', head: ['항목', '값'], rows: [['가 | 나', '**3**']] },
    { kind: 'ol', start: 3, items: ['셋', '넷'] }, { kind: 'ul', items: ['점'] }]);
  for (const bad of ['{', '{"type":"kpi","title":"x","items":[]}', '{"type":"bar","title":"x","items":[["a",-1]]}', '{"type":"constructor","title":"x","items":["a"]}'])
    assert.equal(blocks('```neo-visual\n' + bad + '\n```')[0].kind, 'pre');       // unfit pictures stay readable as text
  assert.equal(evenMarks('**가** 나 **다'), '**가** 나 다'); assert.equal(evenMarks('**가** `나`'), '**가** `나`');
  assert.deepEqual(inline('**굵게** [글](https://a.kr/x) [나쁨](javascript:alert(1))').filter(p => p.tag).map(p => p.tag), ['strong', 'a']);
  assert.deepEqual([dday('2026-12-24', '2026-12-24'), dday('2026-12-27', '2026-12-24')], ['D-day', 'D-3']);
});

test('the radar scope: field is direction, age is distance, score is size', () => {
  const item = (field, day, score = null) => ({ field, day, score });
  const s = scope([item('RAG', '2026-12-24', 5), item('RAG', '2026-12-17'), item('음성', '2026-10-01', 1), item('기타', '')], '2026-12-24');
  assert.deepEqual(s.fields.map(f => [f.name, f.n]), [['RAG', 2], ['음성', 1], ['기타', 1]]);
  assert.ok(s.marks[0].far < s.marks[1].far && s.marks[1].far < s.marks[2].far);
  assert.equal(s.marks[2].far, 1); assert.equal(s.marks[3].far, 1);
  assert.ok(s.marks[0].size > s.marks[2].size);
  const many = scope(Array.from({ length: 60 }, (_, i) => item('분야' + i % 9, '2026-12-20')), '2026-12-24');
  assert.equal(many.fields.length, 6); assert.equal(many.fields.at(-1).name, '기타');
  assert.equal(many.fields.reduce((n, f) => n + f.n, 0), 60);
  for (const m of many.marks) assert.ok(Math.abs(m.angle - many.fields[m.sector].angle) <= many.wide / 2);
  assert.deepEqual(scope([], '2026-12-24').marks, []);
});

test('the month starts on Monday and shows deadlines from both places once', () => {
  const m = month('2026-12-24', 0, { '2026-12-24': { practice: 3, jobs: 1, due: ['가나에너지'], posts: 0 } }, [{ name: '가나에너지', due: '2026-12-24' }]);
  assert.deepEqual([m.title, m.lead, m.cells.length], ['2026년 12월', 1, 31]);
  assert.deepEqual([m.cells[23].today, m.cells[23].due, m.cells[23].heat], [true, ['가나에너지'], 3]);
  assert.equal(dayLine(m.cells[23]), '12월 24일 가나에너지, 연습 3개, 업무 1건');
  assert.equal(dayLine(m.cells[0]), '12월 1일 기록 없음');
  assert.equal(month('2026-01-10', 1).title, '2025년 12월');
  assert.equal(month('2026-12-24', -1).title, '2027년 1월');
});

test('applications are laid out in the order they move, and rank changes are words', () => {
  assert.deepEqual(pipeline([{ stage: '면접' }, { stage: '보류' }, { stage: '지원' }, { stage: '지원' }]).map(g => [g.stage, g.list.length]), [['지원', 2], ['면접', 1], ['보류', 1]]);
  assert.deepEqual([moveText('NEW'), moveText(2), moveText(-1), moveText(0), moveText(null)], ['새로 들어옴', '2계단 오름', '1계단 내림', '', '']);
});

const note = (text, day = '2026-12-24', time = '09:05') => ({ day, time, text });
test('notes: changes show at once and end when the PC names their number', () => {
  const add = newNote('add', { text: ' 새\n메모 ' }, '', new Date(2026, 11, 24, 9, 7), 'note-1');
  assert.deepEqual(add, { v: 1, id: 'note-1', act: 'add', at: '2026-12-24 09:07', text: '새 메모', new: '' });
  const tick = newNote('done', note('하나'), '', undefined, 'note-2'), edit = newNote('edit', note('둘'), '둘 고침', undefined, 'note-3');
  assert.equal(tick.at, '2026-12-24 09:05');
  const state = { notes: { open: [note('하나'), note('둘')], done: [] }, requests: [] }, mine = [add, tick, edit].map(m => ({ ...m, sent: Date.now() }));
  const v = noteView(state, [], mine);
  assert.deepEqual(v.open.map(n => [n.text, !!n.pending]), [['새 메모', true], ['둘 고침', true]]);
  assert.deepEqual([v.done[0].text, v.left.length, state.notes.open.length], ['하나', 3, 2]);
  const after = { notes: { open: [note('둘 고침')], done: [note('하나')] }, requests: [{ id: 'note-1', error: '읽지 못했어요' }, { id: 'note-2', error: '' }, { id: 'note-3', error: '' }] };
  const w = noteView(after, [], mine);
  assert.deepEqual([w.open.length, w.left.map(m => m.id), w.refused], [1, ['note-1'], [{ id: 'note-1', text: '새 메모', why: '읽지 못했어요' }]]);
  assert.equal(noteView(after, [], [{ ...tick, id: 'note-9', sent: 1 }]).left.length, 0);       // long gone from both lists
  assert.equal(noteView(after, [], [{ ...tick, id: 'note-9', unsent: true }]).left.length, 1);
});

test('notes are not counted or listed as requests', () => {
  const state = { requests: [{ id: 'note-1', job: null, error: '' }], jobs: [] };
  assert.deepEqual(requestList(state, ['note-2', 'abc-1'], []).map(r => r.id), ['abc-1']);
  assert.equal(doing(null, ['note-2']).line, 'PC의 네오를 켜면 시작돼요');
});

test('search finds every word in title or text, titles first, and tolerates a particle', () => {
  const items = [{ k: '저널', t: '하루', d: '2026-11-02', x: 'GitHub 백업이 멈췄다' }, { k: '업무', t: '백업 고치기', d: '2026-12-24', x: '자동 저장' }, { k: '위키', t: 'dbt', d: '', x: '모델' }];
  const names = q => find(items, q).hits.map(h => h.item.t);
  assert.deepEqual(names('백업'), ['백업 고치기', '하루']);
  assert.deepEqual(names('github 백업'), ['하루']);
  assert.deepEqual(names('백업을'), ['백업 고치기', '하루']);
  assert.deepEqual([names('없는말'), names('  ')], [[], []]);
  assert.deepEqual(marked('GitHub 백업', ['github', '백업']), [{ text: 'GitHub', on: true }, { text: ' ' }, { text: '백업', on: true }]);
  assert.equal(marked('a<b>', ['zz'])[0].text, 'a<b>');
  const s = snippet('가'.repeat(300) + ' 백업 ' + '나'.repeat(300), ['백업']);
  assert.ok(s.startsWith('… ') && s.includes('백업') && s.endsWith(' …'));
  assert.equal(snippet('## 정리\n\n- **백업** 하기\n- 둘', ['백업']), '정리 백업 하기 둘');
  const months = monthsOf(find(items, '백업').hits, '2026-12-24');
  assert.deepEqual([months.length, months[0].key, months.at(-1), months.at(-2).n], [12, '2026-01', { key: '2026-12', label: '12월', n: 1 }, 1]);
});


test('a quota-held job is not displayed as actively executing',()=>{
  const now=Date.now(), state={pc:{on:true,seen:new Date(now).toISOString()},jobs:[{id:1,status:'대기',quota_retry_at:now/1000+600}]};
  const result=doing(state,[],now);
  assert.equal(result.phase,'idle');assert.match(result.line,/공식 사용량 갱신/);
  assert.match(jobStatus(state.jobs[0]),/한도 갱신 대기.+KST/);
  state.jobs.push({id:2,status:'대기'});
  assert.equal(doing(state,[],now).phase,'thinking');
  assert.equal(jobStatus({status:'완료'}),'완료');
});

test('home summary distinguishes missing state and stored offline counts',()=>{
  const now=Date.parse('2026-01-01T00:00:00Z');
  assert.deepEqual(core.homeFocus(null,now),{due:null,active:null,online:false});
  const data={pc:{on:true,seen:new Date(now).toISOString()},home:{upcoming:[{},{}]},jobs:[
    {state:'queued'},{state:'running'},{state:'cancelling'},{state:'done'},{status:'Claude 작성'},{status:'완료'}]};
  assert.deepEqual(core.homeFocus(data,now),{due:2,active:4,online:true});
  assert.deepEqual(core.homeFocus(data,now+13*60*1000),{due:2,active:4,online:false});
  assert.deepEqual(core.homeFocus({home:{upcoming:[]},jobs:[]},now),{due:0,active:0,online:false});
});

test('research brief is optional for old PCs, filters sources, rejects unsafe links and caps rows',()=>{
  const {researchRows,researchURL}=core;
  assert.deepEqual(researchRows(undefined),[]);
  const g={title:'fixture',source:'GitHub',url:'https://github.com/example/tool'};
  const y={title:'fixture-video',source:'YouTube',url:'https://www.youtube.com/watch?v=ABCDEFGHIJK'};
  const evil={...g,url:'https://github.com.evil.test/example/tool'};
  assert.deepEqual(researchRows({items:[g,y,evil]},'GitHub'),[g]);
  assert.deepEqual(researchRows({items:[g,y,evil]},'YouTube'),[y]);
  assert.equal(researchURL('https://github.com/example/tool/blob/'+'1'.repeat(40)+'/README.md'),'https://github.com/example/tool/blob/'+'1'.repeat(40)+'/README.md');
  for(const u of ['javascript:alert(1)','https://github.com@evil.test/a/b','https://github.com/a/b?redirect=x','https://www.youtube.com/watch?v=ABCDEFGHIJK&redirect=x'])assert.equal(researchURL(u),'');
  assert.equal(researchRows({items:Array(40).fill(g)}).length,30);
  assert.match(read('index.html'),/id="tab-research"/);
});

test('daily research archive is optional and read-only; source URLs and limits are validated',()=>{
  const {researchBriefing}=core;
  assert.equal(researchBriefing(undefined),null);assert.equal(researchBriefing({v:1}),null);
  const candidate={source:'GitHub',title:'fixture',url:'https://github.com/example/tool',
    readme_url:'https://evil.example/a',commit_url:'https://github.com/example/tool/commit/'+'a'.repeat(40),evidence:['fixture'],unknowns:['unknown']};
  const report={v:1,day:'2026-12-27',zone:'Asia/Seoul',created_at:'2026-12-27T01:00:00Z',limited:true,total:6,
    counts:{initial:0,new:3,changed:3},sources:[{source:'github',fresh:false,label:'실패',last_success:null},{source:'bad',fresh:true}],
    items:[{...candidate,url:'javascript:alert(1)'},...Array(6).fill(candidate)]};
  const parsed=researchBriefing(report);
  assert.equal(parsed.limited,true);assert.equal(parsed.total,6);assert.equal(parsed.items.length,5);
  assert.equal(parsed.items[0].readme_url,'');assert.equal(parsed.sources.length,1);assert.equal(parsed.sources[0].fresh,false);
  assert.equal(parsed.read_at,null);assert.equal(parsed.items[0].commit_url,candidate.commit_url);
  assert.equal(researchBriefing({...report,created_at:'invalid'}),null);
  assert.match(read('index.html'),/id="research-daily"/);
  assert.match(read('desk.js'),/저장한 요약 · 실시간 아님/);
});

test('optional private outcomes distinguish job completion from test evidence and reject unsafe links',()=>{
  const {researchOutcomes}=core;
  assert.deepEqual(researchOutcomes(undefined),[]);
  const r={source:'GitHub',title:'sample',url:'https://github.com/sample/tool',phase_label:'실험',state:'done',state_label:'업무 완료',
    test_label:'테스트 실행 안 함',test_evidence:'저장된 결과 보고서',criterion_status:'개별 성공 기준 미검토',
    created:'2026-12-27T00:00:00Z',finished:'2026-12-27T01:00:00Z',pr:'https://github.com/sample/lab/pull/7',
    note:'private note',signature:'private',output:'raw log'};
  const rows=researchOutcomes([{...r,url:'https://evil.test/sample/tool'},...Array(13).fill(r),{...r,state:'invented'}]);
  assert.equal(rows.length,12);assert.equal(rows[0].state,'done');assert.equal(rows[0].test_label,'테스트 실행 안 함');
  assert.equal(rows[0].pr,r.pr);assert.equal(rows[0].note,undefined);assert.equal(rows[0].signature,undefined);assert.equal(rows[0].output,undefined);
  assert.equal(researchOutcomes([{...r,pr:'https://github.com.evil.test/sample/lab/pull/7'}])[0].pr,'');
  assert.match(read('index.html'),/id="lab-past-list"/);assert.match(read('index.html'),/처음 목표를 이뤘는지는 PC에서 직접 확인/);
});

test('optional private research backup status exposes only counts and recorded verification time',()=>{
  const {researchDriveBackup}=core;
  assert.equal(researchDriveBackup(undefined),null);
  const fake={enabled:true,configured:false,counts:{verified:0,pending:5,uploading:0,retry:1},legacy_count:3,last_verified:null,error_label:'Drive 인증 설정 필요',root_id:'private',body:'private content'};
  const state=researchDriveBackup(fake);
  assert.equal(state.configured,false);assert.equal(state.counts.verified,0);assert.equal(state.last_verified,null);
  assert.equal(state.root_id,undefined);assert.equal(state.body,undefined);
  assert.equal(researchDriveBackup({...fake,counts:{...fake.counts,verified:-1}}),null);
  assert.match(read('index.html'),/id="research-drive-state"/);
  assert.match(read('desk.js'),/Drive 연구 백업 · PC 저장 상태/);
});

test('cross-source links are optional private read-only evidence, same repo and video only',()=>{
 const repo='https://github.com/example/tool',commit=repo+'/commit/'+'1'.repeat(40),video='https://www.youtube.com/watch?v=ABCDEFGHIJK';
 const cross_source={repo_url:repo,commit_url:commit,verified_at:'2026-12-27T00:00:00Z',plan_allowed:true,videos:[{url:video,digest:'2'.repeat(64)}]};
 const c={source:'GitHub',title:'fixture',url:repo,commit_url:commit,cross_source};
 assert.deepEqual(core.crossSourceView(c).videos,[video]);
 assert.equal(core.crossSourceView({...c,source:'YouTube',url:'https://www.youtube.com/watch?v=ZZZZZZZZZZZ'}),null);
 assert.equal(core.crossSourceView({...c,cross_source:{...cross_source,repo_url:'https://other.invalid'}}),null);
 assert.equal(core.crossSourceView({...c,cross_source:{...cross_source,videos:[{url:video+'#x',digest:'2'.repeat(64)}]}}),null);
 assert.equal(core.crossSourceView({...c,cross_source:undefined}),null);
 const daily=core.researchBriefing({v:1,day:'2026-12-27',created_at:cross_source.verified_at,limited:false,items:[c]});
 assert.equal(daily.items[0].cross_source.commit,commit);
 assert.match(read('desk.js'),/drawCrossSource/);
});

test('optional recommendation labels ignore raw terms and support explicit daily cap',()=>{
 const r=core.researchRecommendation({status:'topic',label:'injected',priority_count:2,priority_matches:['private']});
 assert.deepEqual(r,{status:'topic',label:'뮤트 주제',priority_count:2});
 assert.equal(core.researchRecommendation({status:'bad',priority_count:2}),null);
 assert.equal(core.researchRecommendation({status:'eligible',priority_count:100}),null);
 const item={source:'GitHub',title:'fixture',url:'https://github.com/example/tool',recommendation:r};
 const day={v:1,day:'2026-12-27',created_at:'2026-12-27T00:00:00Z',limited:false,items:Array(15).fill(item),max_daily:12,deferred:3};
 assert.equal(core.researchBriefing(day).items.length,12);
 assert.equal(core.researchBriefing(day).deferred,3);
 assert.equal(core.researchBriefing({...day,max_daily:100}).items.length,5);
});

const labDesk = (more = {}, outcomes = []) => ({ v: 1, radar: { kpi: { found: 145, analysed: 0, experiments: 0 } }, research: { outcomes }, ...more });
const labState = (on = true, jobs = []) => ({ pc: { on, seen: '2026-12-28T03:00:00Z' }, jobs, home: { today: '2026-12-28', events: [{ title: '모임', day: '2026-12-28', time: '18:00' }], upcoming: [{ name: '예시', role: '분석', due: '2026-12-30', stage: '서류' }], daily_briefing: { research: { sources: [{ source: 'github', fresh: false, last_attempt: '2026-12-28T00:00:00Z' }, { source: 'youtube', fresh: true, last_attempt: '2026-12-27T23:00:00Z' }] } } } });
const LAB_NOW = Date.parse('2026-12-28T03:01:00Z');
const tried = (more = {}) => ({ source: 'GitHub', title: 'a/b', url: 'https://github.com/a/b', phase_label: '실험', state: 'done', created: '2026-12-28T01:00:00Z', finished: '2026-12-28T02:00:00Z', test_label: '테스트 통과 기록', ...more });

test('lab: it never says automatic running is on, or an experiment runs, without a record from the PC', () => {
  const old = core.labView(labDesk(), labState(), LAB_NOW);                     // an older NEO sends no lab record
  assert.equal(old.auto, null); assert.equal(old.title, '아직 끝까지 돌린 실험이 없어요');
  assert.deepEqual(old.line.map(s => s.state), ['on', 'stop', 'off', 'off']);
  assert.deepEqual(old.collect.map(c => [c.name, c.ok]), [['GitHub', false], ['YouTube', true]]);
  const lab = (on, needs = []) => ({ lab: { v: 1, auto: { on, min_score: on ? 4 : 0 }, needs, collect: [{ id: 'youtube', ok: true, last: '2026-12-27T23:00:00Z', next: '2026-12-28T05:00:00Z' }] } });
  assert.equal(core.labView(labDesk(lab(false)), labState(), LAB_NOW).title, '자동 실험은 꺼져 있어요');
  assert.match(core.labView(labDesk(lab(true)), labState(), LAB_NOW).sub, /4점 이상/);
  assert.match(core.labView(labDesk(lab(true, ['models', 'made-up'])), labState(), LAB_NOW).title, /아직 시작하지 못해요/);
  assert.equal(core.labView(labDesk(lab(true, ['models', 'made-up'])), labState(), LAB_NOW).needs.length, 1);
  const off = core.labView(labDesk(lab(true), [tried({ state: 'running', finished: null })]), labState(false), LAB_NOW);
  assert.match(off.title, /PC가 꺼져/); assert.equal(off.tone, 'off');          // a PC that is off runs nothing
  assert.equal(core.labRecord({ v: 1, auto: { on: 'yes' } }), null);
});
test('lab: running, waiting and past experiments are told apart, and only a passed test counts as passed', () => {
  const v = core.labView(labDesk({}, [tried({ state: 'running', finished: null }), tried({ state: 'queued', finished: null }), tried(), tried({ test_label: '테스트 실패 기록' }), tried({ test_label: '테스트 실행 안 함' }), tried({ phase_label: '계획', test_label: '', finished: '2026-12-28T02:30:00Z' })]), labState(), LAB_NOW);
  assert.equal(v.title, '지금 1개를 돌리고 있어요'); assert.equal(v.going.length, 2); assert.equal(v.past.length, 4);
  assert.equal(v.line[3].n, 1); assert.equal(v.line[3].note, '3개 중'); assert.equal(v.last.phase_label, '계획');
  assert.deepEqual(v.past.map(r => core.outcomeLine(r).tone).sort(), ['fail', 'pass', 'skip', 'wait']);
  assert.match(core.outcomeLine({ ...tried({ state: 'failed', phase_label: '계획' }), reason: 'PC에서 AI 로그인이 필요해요.' }).text, /멈췄어요\. PC에서 AI 로그인/);
});
test('requests that keep stopping are told once, not after one failure or while one is running', () => {
  const j = (state, reason) => ({ id: 1, state, status: '', reason });
  assert.deepEqual(core.stuck({ jobs: [j('failed', '이유'), j('failed'), j('done'), j('failed')] }), { n: 2, why: '이유' });
  assert.equal(core.stuck({ jobs: [j('failed'), j('done')] }), null);
  assert.equal(core.stuck({ jobs: [j('running'), j('failed'), j('failed')] }), null);
  assert.equal(core.stuck(null), null);
  assert.equal(core.jobKind({ status: '중단' }), 'failed');                      // an older PC sends only the word
});
test('the lab says when a video is being read, and a missing repository key does not hold reading back', () => {
  const video = (state, id) => ({ id, state, created: '2026-12-28 02:55:00', task: '[AI 기술 레이더] 예시 채널 새 영상 분석' }), step = (needs, jobs, on = true) => {
    const { label, n, state, note } = core.labView({ ...labDesk({ lab: { v: 1, auto: { on: false, min_score: 0 }, needs, collect: [] } }), radar: { kpi: { found: 3, analysed: 0 } } }, labState(on, jobs), LAB_NOW).line[1]; return [label, n, state, note]; };
  assert.deepEqual(step(['github', 'sandbox'], []), ['분석', 0, 'off', '아직 없음']);
  assert.deepEqual(step(['models'], []), ['분석', 0, 'stop', '준비 필요']);
  assert.deepEqual(step(['github'], [video('running', 11), video('done', 10)]), ['분석', 1, 'live', '하는 중']);
  assert.deepEqual(step(['github'], [video('done', 10)]), ['분석', 1, 'on', '자동']);
  assert.equal(step(['github'], [video('running', 11)], false)[2], 'off');
});

test('the dial holds today in Korea: jobs, events and the next look, each at its hour', () => {
  const jobs = [{ created: '2026-12-28 00:00:00', state: 'done' }, { created: '2026-12-27 12:00:00', state: 'failed' }];
  const desk = { lab: { v: 1, auto: { on: false }, collect: [{ id: 'youtube', ok: true, next: '2026-12-28T05:00:00Z' }, { id: 'github', ok: true, next: '2026-12-29T00:00:00Z' }] } };
  const d = core.dayMarks(labState(true, jobs), desk, LAB_NOW);
  assert.deepEqual(d.marks.map(m => [m.kind, +(m.at * 24).toFixed(2)]), [['done', 9], ['event', 18], ['collect', 14]]);
  assert.equal((d.now * 24).toFixed(2), '12.02'); assert.match(d.words, /오늘 맡긴 일 1건, 다음 자동 수집 오후 2:00/);
  assert.match(core.dayMarks(labState(false, jobs), desk, LAB_NOW + 36e5).words, /부터 꺼져 있어요/);
  assert.doesNotMatch(core.when('2026-12-28T05:00:00Z') + core.clockText(Date.parse('2026-12-28T00:00:00Z')), /AM|PM/);
  assert.deepEqual(core.comingDays(labState().home).map(x => [x.title, x.left]), [['모임', 'D-day'], ['예시 분석', 'D-2']]);
});

test('유튜브 and GitHub say what was analysed, what waits and why, and a request for one is found again', async () => {
  const { watchView, videoTask, repoTask, repoJob, docFacts, newRequest } = await import('../docs/neo/core.js');
  const now = Date.now(), pc = { on: true, seen: new Date(now).toISOString() }, url = 'https://www.youtube.com/watch?v=aaaaaaaaaa1';
  const v = { title: '새 모델로 만든 데이터 파이프라인을 처음부터 끝까지 아주 길게 설명하는 영상 제목 👩‍💻', channel: '예시 채널', field: 'AI', day: '2026-01-02', url, score: null, summary: '', fresh: true };
  const desk = (more = {}) => ({ radar: { items: [v], kpi: { channels: 35, found: 145, analysed: 0 } }, github: { today: [{}, {}] }, ...more });
  const lab = needs => ({ v: 1, auto: { on: false, min_score: 0 }, needs, collect: [] });
  // nothing analysed yet: the count, the reason the PC sent, and nothing invented when an older PC sends none
  assert.match(watchView(desk(), { pc }, now).title, /아직 분석한 영상이 없어요/);
  assert.match(watchView(desk(), { pc }, now).text, /새 영상 145개를 찾았어요.*아직 시작하지 못했어요/);
  assert.match(watchView(desk({ lab: lab(['models']) }), { pc }, now).text, /남은 한도를 확인하지 못해/);
  assert.match(watchView(desk({ lab: lab(['programs']) }), { pc }, now).text, /실행 프로그램을 찾지 못해/);
  assert.match(watchView(desk(), { pc: { ...pc, on: false } }, now).text, /다시 연결되면/);
  assert.equal(watchView(desk(), { pc }, now).short, '새 영상 145개, 저장소 2개');
  assert.equal(watchView(null, null, now).short, '아직 모은 것이 없어요');
  // the request is one the PC's own list of analyses recognises (radar.py: TAG … 새 영상 분석, 영상:, youtube link)
  const task = newRequest(videoTask(v), 'debate', true).task, [head, title] = task.split('\n');
  assert.match(head, /^\[AI 기술 레이더\] 예시 채널 새 영상 분석/); assert.equal(title, '영상: ' + v.title); assert.ok(task.includes('링크: ' + url));
  assert.ok([...head].length <= 120, 'the PC sends the first 120 letters of the first line'); assert.ok(task.isWellFormed?.() ?? true);
  assert.equal(videoTask({ ...v, url: 'https://example.com/watch?v=aaaaaaaaaa1' }), '');
  const job = (state, text, detail = true) => ({ pc, jobs: [{ id: 7, task: text, state, status: '', detail }] });
  assert.equal(watchView(desk(), job('running', head), now).items[0].asked, '지금 분석하고 있어요.');
  assert.match(watchView(desk(), job('running', head), now).title, /지금 영상을 분석하고/);
  const read = watchView(desk(), job('done', head), now); assert.equal(read.items[0].job, 7); assert.equal(read.items[0].fresh, false); assert.equal(read.done, 1);
  assert.equal(watchView(desk(), job('failed', head), now).items[0].asked, undefined);      // a stopped one can be asked again
  // the same video is not shown twice once its analysis is on the PC's list
  const both = desk(); both.radar.items = [{ ...v, fresh: undefined, score: 4, summary: '요약', job: 7 }, v];
  assert.equal(watchView(both, { pc }, now).items.length, 1);
  assert.equal(repoTask('a/b c'), ''); const line = repoTask('sample-lab/tiny-etl').split('\n')[0];
  assert.deepEqual(repoJob(job('done', line), 'sample-lab/tiny-etl'), { id: 7, done: true, text: '' });
  assert.equal(repoJob(job('done', line), 'sample-lab/tiny'), null); assert.equal(repoJob(job('failed', line), 'sample-lab/tiny-etl'), null);
  assert.equal(docFacts({ status: 'documented', purpose: '데이터 파이프라인 언급 (README 5행)', features: ['문서 기능 구체 확인 전'], usage: ['명령줄 사용 언급 (README 9행)'] }), '데이터 파이프라인 언급 (README 5행), 명령줄 사용 언급 (README 9행)');
  assert.equal(docFacts({ status: 'pending', purpose: '원문 분석 대기' }), '');
});

test('what is left of each plan is what the PC read, and an old number is not shown as today\'s', () => {
  const { usageView } = core, now = Date.UTC(2026, 0, 2, 3), s = now / 1000;
  assert.equal(usageView({ v: 1 }, now), null); assert.equal(usageView(null, now), null);        // an older PC
  const rows = usageView({ usage: [
    { id: 'codex', name: 'ChatGPT', accounts: [{ name: '', at: s, windows: [{ label: '5시간', used: 95.4, resets_at: s + 60 }, { label: '주간', used: 70, resets_at: null }, { label: '월간', used: 99, resets_at: s - 1 }, { label: 'x', used: 'a' }] }] },
    { id: 'claude', name: 'Claude', accounts: [{ name: '', windows: [], error: '다시 로그인이 필요해요.' }, { name: '계정 2', at: s, windows: [{ label: '5시간', used: 130 }] }] }] }, now);
  assert.deepEqual(rows[0].windows.map(w => [w.label, w.left, w.level]), [['5시간', 5, 'low'], ['주간', 30, 'mid'], ['월간', null, '']]);
  assert.match(rows[0].windows[0].text, /에 갱신$/); assert.equal(rows[0].windows[1].text, ''); assert.match(rows[0].windows[2].text, /갱신됐어요/);
  assert.equal(rows[1].note, '다시 로그인이 필요해요.'); assert.equal(rows[2].name, 'Claude 계정 2'); assert.equal(rows[2].windows[0].left, 0);
});

test('a collecting period is worded, counted and sent as the PC reads it', async () => {
  const { label, held, problem, periodRequest, progress, same, seoul } = await import('../docs/neo/period.js');
  const now = Date.UTC(2026, 11, 28, 16);                                      // already the 29th in Korea
  assert.equal(seoul(now), '2026-12-29');
  assert.deepEqual([3, 7, 14, 30, 90, 10].map(days => label({ days })), ['최근 3일', '최근 1주', '최근 2주', '최근 1개월', '최근 3개월', '최근 10일']);
  assert.equal(label({ start: '2026-12-01', end: null }, now), '12월 1일부터'); assert.equal(label({ start: '2025-12-30', end: '2026-01-02' }, now), '2025년 12월 30일부터 1월 2일까지'); assert.equal(label(null), '');
  const days = { '2026-12-29': 1, '2026-12-23': 2, '2026-12-22': 4, '2026-11-01': 8 };
  assert.equal(held(days, { days: 7 }, now), 3); assert.equal(held(days, { days: 1 }, now), 1); assert.equal(held(days, { start: '2026-11-01', end: '2026-12-22' }, now), 12); assert.equal(held(days, { start: '2026-12-22', end: null }, now), 7); assert.equal(held(undefined, { days: 7 }, now), 0);
  assert.equal(problem({ days: 7 }, now), ''); assert.equal(problem({ start: '2026-12-01', end: '' }, now), '');
  for (const wrong of [{ start: null }, { start: '2026-12-30' }, { start: '2026-12-10', end: '2026-12-01' }, { start: '2025-01-01' }]) assert.ok(problem(wrong, now));
  // phone_bridge.parse_period: period-<13 digits>-<8 letters or digits>
  const sent = periodRequest('youtube', { days: 30 }, now); assert.match(sent.id, /^period-\d{13}-[a-z0-9]{8}$/); assert.deepEqual({ ...sent, id: '' }, { v: 1, id: '', source: 'youtube', days: 30 });
  assert.deepEqual({ ...periodRequest('github', { start: '2026-12-01', end: '' }, now), id: '' }, { v: 1, id: '', source: 'github', start: '2026-12-01', end: null });
  assert.ok(periodRequest('youtube', { days: 3 }, now).id < periodRequest('youtube', { days: 3 }, now + 1).id);
  const mine = { id: 'period-1', at: now }, state = (requests, later) => ({ requests, pc: { seen: new Date(now + later).toISOString() } });
  assert.equal(progress(undefined, state([], 0)), ''); assert.equal(progress(mine, state([], 60e3)), 'going'); assert.equal(progress(mine, null), 'going'); assert.equal(progress(mine, state([], 2 * 3600e3)), 'lost');
  assert.equal(progress(mine, state([{ id: 'period-1', error: '' }], 0)), 'taken'); assert.equal(progress(mine, state([{ id: 'period-1', error: '안 돼요' }], 0)), '안 돼요');
  assert.ok(same({ days: 7 }, { days: 7 })); assert.ok(!same({ days: 7 }, null)); assert.ok(same({ start: 'a', end: '' }, { start: 'a', end: null }));
  // a period is no request of its own in 보낸 요청, and NEO is not "receiving a request" because of it
  assert.deepEqual(core.requestList({ requests: [{ id: sent.id, job: null, error: '' }] }, [sent.id], []), []);
  assert.equal(core.doing({ pc: { on: true, seen: new Date(now).toISOString() }, jobs: [] }, [sent.id], now).phase, 'idle');
});

test('experiment reports: only known results, known bases and https links get through', () => {
  const r = { id: '2026-12-27-gh-a', title: '연습', day: '2026-12-27', result: 'pass', verdict: '채택', conclusion: '통과했어요.', measures: [['검출률', '9/10건'], ['빈 값', '']], facts: [['확인', '7개 통과'], ['추정', '열 배 빨라요']], told: ['AI 설명', 3], limits: [], url: 'javascript:alert(1)', pr: 'https://github.com/a/b/pull/1', learned: true };
  const read1 = more => core.labReports({ lab: { reports: [{ ...r, ...more }] } });
  const [one] = read1({});
  assert.deepEqual(one.facts, [{ text: '7개 통과', basis: '시험을 실제로 돌린 기록' }]);
  assert.deepEqual([one.measures, one.told, one.url, one.pr], [[['검출률', '9/10건']], ['AI 설명'], '', 'https://github.com/a/b/pull/1']);
  assert.equal(read1({ learned: 'yes' })[0].learned, false);
  assert.deepEqual([read1({ result: 'amazing' }), read1({ id: '../x' }), read1({ title: null }), core.labReports({ lab: {} }), core.labReports(null)], [[], [], [], [], []]);
});

test('files go on a branch of their own, and the request names exactly those bytes', async () => {
  const calls = []; let broken = false;
  const answer = (status, value) => ({ ok: status < 400, status, json: async () => value });
  const gate = hub('k', async (url, how = {}) => {
    const path = url.split('neo-data')[1], sent = how.body ? JSON.parse(how.body) : null; calls.push([how.method, path, sent]);
    if (!path) return answer(200, { private: true, permissions: { push: true } });
    if (path === '/git/blobs') return answer(201, { sha: broken ? 'f'.repeat(40) : createHash('sha1').update(`blob ${Buffer.from(sent.content, 'base64').length}\0`).update(Buffer.from(sent.content, 'base64')).digest('hex') });
    if (path === '/git/refs') return answer(422, {});                       // it is there from the try before
    return answer(201, { sha: 'c'.repeat(40) });
  });
  const bytes = new TextEncoder().encode('달,값\n1월,3\n'), sha = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
  const request = newRequest('표로', 'pair', false, 'req-00000009', { files: [{ name: '표.csv', sha, size: bytes.length }], make: 'xlsx' });
  await gate.send(request, [{ name: '표.csv', bytes, sha }]);
  assert.deepEqual(calls.map(c => c[1]), ['', '/git/blobs', '/git/trees', '/git/commits', '/git/refs', '/contents/requests/req-00000009.json']);
  assert.deepEqual(calls[3][2].parents, []); assert.equal(calls[4][2].ref, 'refs/heads/phone-files/req-00000009');
  assert.deepEqual(JSON.parse(Buffer.from(calls[5][2].content, 'base64')).files, [{ name: '표.csv', sha, size: bytes.length }]);
  assert.doesNotMatch(Buffer.from(calls[5][2].content, 'base64').toString(), /1월,3/, 'the request itself holds no contents');
  broken = true; calls.length = 0;
  await assert.rejects(gate.send(request, [{ name: '표.csv', bytes, sha }]), /온전히 가지 않았어요/); assert.ok(!calls.some(c => String(c[1]).includes('requests')));
});

test('마감 알림: where this phone stands, and what the list of deadlines says', () => {
  const { alertStep, deadlineRows, comingDays } = core, now = Date.now(), at = min => new Date(now - min * 60000).toISOString();
  const state = (more = {}) => ({ capabilities: { due_alerts: true }, alerts: { key: 'k', phones: [] }, requests: [], pc: { on: true, seen: at(0) }, ...more });
  const yes = { can: true, permission: 'granted' }, own = { want: true, device: 'd1', id: 'push-1', at: now };
  assert.equal(alertStep(state({ capabilities: {} }), own, yes), 'old');
  assert.equal(alertStep(null, own, yes), 'old');
  assert.equal(alertStep(state(), own, { can: false, permission: '' }), 'none');
  assert.equal(alertStep(state(), own, { can: true, permission: 'denied' }), 'denied');
  assert.equal(alertStep(state(), {}, yes), 'off');
  assert.equal(alertStep(state(), own, { can: true, permission: 'default' }), 'off');
  assert.equal(alertStep(state(), own, yes), 'going');
  assert.equal(alertStep(state({ alerts: { key: 'k', phones: ['d1'] } }), own, yes), 'on');
  assert.equal(alertStep(state({ requests: [{ id: 'push-1', error: '안 돼요' }] }), own, yes), 'off');
  assert.equal(alertStep(state({ requests: [{ id: 'push-1', error: '' }] }), own, yes), 'lost');          // taken once, and the PC has it no more
  assert.equal(alertStep(state(), { ...own, at: now - 3600e3 }, yes), 'lost');                             // the PC was on and never got it
  const app = (id, more) => ({ id, name: id, role: '', stage: '준비 중', due: '2027-01-01', time: '23:59', sent: false, ...more });
  const apps = [app('a'), app('b', { due: '2027-01-31', time: '' }), app('c', { due: '2026-12-20' }), app('d', { due: '' }), { name: 'old', due: '2027-01-05' }];
  const seen = deadlineRows(state({ applications: apps }), { a: { sent: true, id: 'apply-1' } }, '2026-12-29');
  assert.deepEqual(seen.list.map(a => [a.id, a.left, a.soon, a.closes, a.sent, a.going]), [['a', 'D-3', true, '1월 1일(금) 23:59까지', true, true], ['b', 'D-33', false, '1월 31일(일), 시각은 공고에 없어요', false, false]]);
  assert.deepEqual(Object.keys(seen.marks), ['a']);
  assert.deepEqual(deadlineRows(state({ applications: apps, requests: [{ id: 'apply-1', error: '' }] }), seen.marks, '2026-12-29').marks, {});
  assert.equal(comingDays({ today: '2026-12-29', upcoming: [{ name: '가', due: '2027-01-01', stage: '준비 중', time: '23:59' }] })[0].text, '준비 중, 23:59까지');
  assert.equal(requestList({ requests: [{ id: 'push-1', job: null, error: '' }, { id: 'apply-1', job: null, error: '' }] }, ['push-2'], []).length, 0);
});

test('the part that shows alerts always shows one, opens only this page, and leaves loading alone', async () => {
  const vm = await import('node:vm'), on = {}, shown = [], did = [];
  const page = { url: 'https://site.example/neo/index.html#home', postMessage: m => did.push(m), focus: async () => did.push('focus') };
  let open = [page];
  vm.runInNewContext(read('sw.js'), { URL, self: { location: { href: 'https://site.example/neo/sw.js' }, addEventListener: (k, f) => { on[k] = f; }, skipWaiting() {},
    registration: { showNotification: async (title, more) => shown.push({ title, ...more }) }, clients: { matchAll: async () => open, openWindow: async u => did.push(u) } } });
  assert.equal(on.fetch, undefined);
  const push = async data => { let work; on.push({ data: data === null ? null : { json: () => JSON.parse(data) }, waitUntil: p => { work = p; } }); await work; return shown.at(-1); };
  const note = await push(JSON.stringify({ v: 1, title: '예시전력 마감 3일 전', body: '데이터', tag: 'due-1', go: '#prep/deadlines' }));
  assert.deepEqual([note.title, note.body, note.tag, note.renotify, note.data.go], ['예시전력 마감 3일 전', '데이터', 'due-1', true, '#prep/deadlines']);
  for (const odd of [null, 'not json', 'null', '{"title":5,"go":"https://evil.example"}']) { const n = await push(odd); assert.match(n.title, /지원 마감/); assert.equal(n.data.go, '#home'); }
  assert.equal(shown.length, 5);
  const press = async go => { let work; on.notificationclick({ notification: { close() {}, data: { go } }, waitUntil: p => { work = p; } }); await work; };
  await press('#prep/deadlines'); assert.equal(JSON.stringify(did), '[{"go":"#prep/deadlines"},"focus"]');
  open = [{ url: 'https://site.example/' }]; await press('#prep/deadlines'); assert.equal(did.at(-1), 'https://site.example/neo/#prep/deadlines');
});
