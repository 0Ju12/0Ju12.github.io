// The pictures of NEO's analyses: what a card takes from an analysis' words, and what the map does with little or odd data.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { cardOf, compare, insightView, layout, mapOf, sentence } from '../docs/neo/insight.js';
import { FIRST, FULL, MAP, OLD } from './neo-insight-sample.mjs';

test('a card holds only what the analysis says', () => {
  const c = cardOf(FULL);
  assert.deepEqual([c.guess, c.score, c.tech], [true, 4, ['벡터 검색', '글자 그대로 찾기', '마크다운 문서']]);
  assert.match(c.line, /채우는 방법입니다\.$/); assert.equal(c.flow.items.length, 5); assert.equal(c.time.value, '약 5~7시간');
  assert.match(c.cost, /무료 모델로 충분합니다\.$/); assert.deepEqual(c.goal, ['번호 질문 정답 30개 중 27개', '답 시간 1초 이하']);
  assert.deepEqual(c.fit, [{ name: 'data-projects', level: 5, word: '5/5' }, { name: '네오 (personal-assistant)', level: 3, word: '보통' }], 'a 404 is not a score of 4');
  assert.deepEqual(c.care.map(x => x.name), ['보안', '난이도']);
});
test('an analysis with gaps shows the rest, and one without the parts gets no card', () => {
  const cut = FULL.slice(0, FULL.indexOf('## 실험 제안')), c = cardOf(cut);
  assert.deepEqual([c.time, c.cost, c.goal, c.care], [null, '', [], []]); assert.equal(c.score, 4); assert.ok(c.flow);
  assert.equal(cardOf(FULL.replace('관련도 점수: 4/5', '점수를 정하지 못했습니다.')).score, null);
  assert.equal(cardOf(FULL.replace('"items":["질문', '"items":[질문')).flow, null, 'a broken figure is left to the text');
  assert.equal(cardOf(FULL.replace('추정: 자막 없이 분석함', '자막으로 분석함')).guess, false);
  for (const text of [OLD, '', null, undefined, '## 한 줄 요약\n짧음\n## 핵심 기술\n']) assert.equal(cardOf(text), null);
});
test('who works is said beside the time, and no time is made up', () => {
  const time = words => cardOf(FULL.replace(/예상 소요 시간 \|[^\n]*\|/, `예상 소요 시간 | ${words} |`)).time;
  assert.equal(time('Claude에게 맡기면 약 2분입니다.').value, 'AI가 하면 약 2분'); assert.equal(time('직접 하면 반나절~하루로 어림.').value, '반나절~하루');
  assert.equal(time('비슷한 기록이 없어 적지 않습니다.'), null); assert.equal(sentence('값은 1.5배입니다. 다음 문장.'), '값은 1.5배입니다.');
});
test('the comparison waits for ten of each and keeps the rare apart from the common', () => {
  const c = compare(insightView(MAP)); assert.ok(c.ready); assert.equal(c.both[0].name, '에이전트 스킬');
  assert.ok(c.both.every(r => r.a >= 8 && r.b >= 8) && c.video.every(r => r.b < 8) && c.github.every(r => r.a < 8));
  assert.equal(compare(insightView(FIRST)).ready, false); assert.equal(compare(insightView({ ...MAP, repos: { n: 9 } })).ready, false);
});
test('no ball or name covers another, on the phone and on the PC, and the same data gives the same picture', () => {
  const big = { ...MAP, topics: MAP.topics.map(t => ({ ...t, videos: t.videos * 9 })) };
  for (const data of [MAP, FIRST, big]) for (const [W, H, k, size] of [[350, 500, .8, 13], [640, 540, 1.05, 14.5]]) {
    const m = mapOf(insightView(data)), N = layout(m.topics, m.links, W, H, k, size); assert.ok(N.length <= 12);
    N.forEach((p, i) => { assert.ok(p.x - p.hw >= -1 && p.x + p.hw <= W + 1 && p.y - p.up >= -1 && p.y + p.dn <= H + 1, p.name);
      N.slice(i + 1).forEach(q => assert.ok(p.hw + q.hw <= Math.abs(p.x - q.x) + 1 || (p.y < q.y ? p.dn + q.up : q.dn + p.up) <= Math.abs(p.y - q.y) + 1, p.name + ' and ' + q.name)); });
    assert.deepEqual(layout(m.topics, m.links, W, H, k, size), N);
  }
});
test('data from another version never breaks the picture', () => {
  for (const data of [null, 7, {}, { videos: {}, topics: 'x' }]) assert.equal(insightView(data), null);
  const v = insightView({ videos: { n: 'x' }, topics: [null, { name: 'A', videos: 2, sure: 9, items: [null, {}] }], links: [[0, 5, 1], [0, 0, 1], 'x'] });
  assert.deepEqual([v.videos.n, v.repos.n, v.topics[0].sure, v.topics[0].items, v.links], [0, 0, 2, [], []]);
});
test('nothing personal or outside is written in the public files', () => {
  for (const file of ['../docs/neo/insight.js', './neo-insight-sample.mjs']) {
    const text = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.deepEqual(text.match(/https?:\/\/[a-z][^'"\s]+/g) || [], file.includes('docs') ? ['http://www.w3.org/2000/svg'] : []); assert.doesNotMatch(text, /영주|github_pat|@[\w.]+\.\w+/);
  }
});
