// 예약 on the phone: the words that become a time, what is on its way to the PC, and that this file is the PC's.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { laterRequest, nextAt, planRequest, planWords, readWhen, wrong } from '../docs/neo/later.js';
import { records } from './neo-phone-fixture.mjs';

const now = Date.parse('2026-12-29T10:20:00+09:00'), read = t => readWhen(t, now);
test('a time in the words becomes a plan, and ordinary requests stay as they are', () => {
  for (const [said, kind, text, when] of [
    ['내일 9시에 서류 내라고 알려 줘', 'tell', '서류 내기', '내일 12월 30일(수) 오전 9시'], ['평일 아침 8시에 AI 뉴스 정리해 줘', 'work', 'AI 뉴스 정리해 줘', '평일 오전 8시'],
    ['두 시간 뒤에 전화하라고 알려 줘', 'tell', '전화하기', '오늘 12월 29일(화) 오후 12시 20분'], ['매달 25일 저녁 7시에 가계부 쓰라고 알려 줘', 'tell', '가계부 쓰기', '매달 25일 오후 7시'],
  ]) { const p = read(said); assert.deepEqual([p.offer, p.kind, p.text, planWords(p, now)], [true, kind, text, when], said); assert.equal(wrong(p, now), ''); }
  for (const said of ['내일 면접 예상 질문 뽑아 줘', '내일 6시까지 제출할 자소서 고쳐 줘', '어제 모은 공고를 마감 순서로 정리해 줘', '매일 운동 계획 짜 줘', '']) assert.ok(!read(said)?.offer, said);
});
test('what is wrong with a plan is said before it is sent', () => {
  const p = read('내일 9시에 서류 내라고 알려 줘');
  assert.match(wrong({ ...p, date: '2026-12-28' }, now), /지난 시각/); assert.match(wrong({ ...p, date: '2026-02-30' }, now), /날짜/); assert.match(wrong({ ...p, text: ' ' }, now), /적어/);
  assert.match(wrong({ ...p, repeat: 'weekly', days: [] }, now), /요일/); assert.match(wrong({ ...p, date: '2028-01-01' }, now), /1년/);
  assert.equal(new Date(nextAt({ ...p, repeat: 'monthly', days: [31] }, Date.parse('2027-02-01T00:00:00+09:00'))).toISOString(), '2027-02-28T00:00:00.000Z');
  const r = planRequest(p, { mode: 'pair', web: true }, now, 'abcd0001');
  assert.deepEqual(r, { v: 1, id: `later-${now}-abcd0001`, act: 'add', kind: 'tell', text: '서류 내기', repeat: '', days: [], date: '2026-12-30', hhmm: '09:00', mode: '', web: false });
  assert.equal(laterRequest('off', { item: r.id }, now, 'abcd0002').item, r.id);
});
test('a press is on its way until the PC names it', async () => {
  globalThis.navigator ??= {}; globalThis.document ??= { querySelector: () => null };
  const { planView } = await import('../docs/neo/plans.js'), { state } = records(now, { plans: true }), add = planRequest(read('내일 9시에 서류 내라고 알려 줘'), {}, now, 'abcd0001');
  const off = laterRequest('off', { item: state.later.items[0].id }, now, 'abcd0002'), before = planView(state, [add, off]);
  assert.deepEqual([before.view.items.length, before.added, before.busy], [3, [add.id], [off.item]]);
  state.requests.unshift({ id: add.id, error: '안 돼요' }, { id: off.id, error: '' }); const after = planView(state, [add, off]);
  assert.deepEqual([after.going, after.refused.map(r => r.id), after.view.items.length], [[], [add.id], 2]);
  assert.deepEqual(planView(null, []).view, { rings: [], items: [] });
});
test('the note on the phone may open a result, and nothing else than this page', () => {
  const go = new RegExp(/\/\^#.+?\$\//.exec(readFileSync(new URL('../docs/neo/sw.js', import.meta.url), 'utf8'))[0].slice(1, -1));
  for (const ok of ['#home', '#ask/later', '#job/41', '#prep/deadlines']) assert.match(ok, go);
  for (const no of ['https://evil.example', '#job/41/x', '#a/1', '#job/']) assert.doesNotMatch(no, go);
});
