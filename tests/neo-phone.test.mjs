// 폰용 네오(docs/neo)의 규칙 점검: 접속 키 확인, 요청은 한 번만, PC 상태, 결과를 글자로만 보여 주기
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = name => fs.readFileSync(new URL('../docs/neo/' + name, import.meta.url), 'utf8');
const core = await import('data:text/javascript;base64,' + Buffer.from(read('core.js')).toString('base64'));
const { hub, newRequest, pcStatus, requestList, dday, blocks, inline, doing } = core;
const reply = (status, body) => ({ ok: status < 300, status, json: async () => body });

test('the page is public: only its own scripts, only the GitHub API, nothing private, not in search', () => {
  const html = read('index.html');
  assert.match(html, /connect-src https:\/\/api\.github\.com;/);
  assert.match(html, /script-src 'self';/);
  assert.match(html, /noindex,nofollow/);
  assert.doesNotMatch(html, /<script(?![^>]*src=)|\son\w+=|\sstyle=/);
  for (const f of ['index.html', 'app.js', 'core.js', 'look.js']) assert.doesNotMatch(read(f), /github_pat_[A-Za-z0-9]|innerHTML|insertAdjacentHTML/);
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
  const gate = hub('k', async (url, init) => { calls.push([url, init]); return reply(status, {}); });
  await gate.send(request);
  status = 422; await gate.send(request);
  status = 500; await assert.rejects(gate.send(request));
  assert.equal(new Set(calls.map(c => c[0])).size, 1);
  assert.match(calls[0][0], /^https:\/\/api\.github\.com\/repos\/0Ju12\/neo-data\/contents\/requests\/[a-z0-9][a-z0-9-]{7,59}\.json$/);
  const sent = JSON.parse(Buffer.from(JSON.parse(calls[0][1].body).content, 'base64').toString('utf8'));
  assert.deepEqual(sent, { v: 1, id: request.id, task: '한전 지원서 "다시" 봐줘\n둘째 줄', mode: 'debate', web: true });
});

test('a job address cannot reach another file', async () => {
  const gate = hub('k', async () => assert.fail('no call'));
  assert.equal(await gate.job('../../x'), null);
});

test('the PC is on, off since its last sign, or never connected', () => {
  const now = Date.parse('2026-12-24T03:00:00Z'), pc = (on, seen) => ({ pc: { on, seen } });
  assert.equal(pcStatus(pc(true, '2026-12-24T02:55:00+00:00'), now).on, true);
  assert.match(pcStatus(pc(true, '2026-12-24T02:40:00+00:00'), now).text, /꺼짐 · .+부터/);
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
  assert.deepEqual(inline('**굵게** [글](https://a.kr/x) [나쁨](javascript:alert(1))').filter(p => p.tag).map(p => p.tag), ['strong', 'a']);
  assert.deepEqual([dday('2026-12-24', '2026-12-24'), dday('2026-12-27', '2026-12-24')], ['D-day', 'D-3']);
});
