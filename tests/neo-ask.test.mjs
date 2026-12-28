// 되묻기 on the phone: what happens without an answer, what is on its way, and that this file is the PC's.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { askRequest, silence, untilWords, usedWords } from '../docs/neo/ask.js';
import { doing, isNote, jobStatus } from '../docs/neo/core.js';
import { records } from './neo-phone-fixture.mjs';

const now = Date.parse('2026-12-29T14:20:00+09:00');
test('the card says what happens when nobody answers', () => {
  assert.equal(untilWords('2026-12-29T06:20:00+00:00', now), '오후 3시 20분'); assert.equal(untilWords('2026-12-29T15:00:00+00:00', now), '12월 30일 오전 12시');
  assert.match(silence({ until: '', assume: '' }, now), /답을 주실 때까지 이 일은 시작하지 않아요/);
  assert.equal(silence({ until: '2026-12-29T06:20:00+00:00', assume: '채용 담당자' }, now), '답이 없으면 오후 3시 20분에 이렇게 생각하고 시작해요: 채용 담당자');
  assert.match(silence({ until: '2026-12-29T01:00:00+00:00', assume: '채용 담당자' }, now), /^답이 없어 곧/);
  assert.equal(usedWords({ asked: 0, calls: 0 }), ''); assert.match(usedWords({ asked: 3, calls: 2 }), /3번 여쭸고.*2번 더 썼어요/); assert.match(usedWords({ asked: 3, calls: 0 }), /더 쓰지는 않았어요/);
});
test('an answer is on its way until the PC names it, and a refused one says why', async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  const { askState } = await import('../docs/neo/questions.js'), { state } = records(Date.now(), { asks: 'guess' }), r = askRequest('answer', 42, { pick: 0 }, now, 'abcd0001');
  assert.deepEqual(r, { v: 1, id: `ask-${now}-abcd0001`, act: 'answer', job: 42, pick: 0 }); assert.ok(isNote(r.id));
  assert.deepEqual(askState(state, [r]).going, { 42: true });
  assert.match(askState({ ...state, pc: { ...state.pc, on: false } }, [r]).going[42], /PC를 켜면/);
  const refused = askState({ ...state, requests: [{ id: r.id, error: '답을 읽지 못했어요.' }] }, [r]);
  assert.deepEqual([refused.going, refused.errors], [{}, { 42: '답을 읽지 못했어요.' }]);
  assert.deepEqual(askState({ ...state, asks: { open: [] } }, [r]).left, []);
});
test('a waiting job says so instead of standing in line', () => {
  const { state } = records(Date.now(), { asks: 'wait' }), job = state.jobs.find(j => j.id === 42);
  assert.equal(jobStatus(job), '답을 기다려요');
  assert.equal(doing({ ...state, jobs: [job] }).line, '여쭤볼 것이 하나 있어요');
});
test('the phone and the PC draw the same card', { skip: !existsSync(new URL('../../personal-assistant/neo_ask.js', import.meta.url)) && 'the PC app is not beside this folder' }, () => {
  for (const kind of ['js', 'css']) assert.equal(readFileSync(new URL(`../docs/neo/ask.${kind}`, import.meta.url), 'utf8'), readFileSync(new URL(`../../personal-assistant/neo_ask.${kind}`, import.meta.url), 'utf8'));
});
