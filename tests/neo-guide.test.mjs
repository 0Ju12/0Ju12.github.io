// 할 수 있는 일: the list says only what the page can really do. (Drawing it is checked in neo-phone-browser.mjs.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIELDS, JOBS, LATER, NEED, ready } from '../docs/neo/guide.js';

const page = readFileSync(new URL('../docs/neo/index.html', import.meta.url), 'utf8');
const live = (pc = 'on', needs = [], here = 'phone', files = true) => ({ here, pc, needs, files, done: {} });
const tone = (id, l) => ready(JOBS.find(j => j.id === id), l).tone;

test('every job is complete, in a known field, and unique', () => {
  assert.equal(new Set(JOBS.map(j => j.id)).size, JOBS.length);
  for (const f of FIELDS) assert.ok(JOBS.some(j => j.field === f.id), f.id);
  for (const j of JOBS) {
    assert.ok(FIELDS.some(f => f.id === j.field), j.id); assert.ok(['both', 'pc', 'here', 'auto'].includes(j.at), j.id);
    assert.equal(j.scene.length, 3, j.id); assert.equal(j.caps.length, 3, j.id); assert.ok(j.steps.length > 1 && Object.keys(j.sample).length === 1, j.id);
    assert.ok(j.task ? j.mode : j.open, `${j.id} can be asked for or opened`); if (j.at === 'pc' && !j.open?.phone) assert.ok(j.path, `${j.id} says where on the PC`);
    for (const n of j.needs || []) assert.ok(NEED[n], n);
  }
});
test('what the phone asks for is a way the phone offers, and every link leads to a screen', () => {
  for (const j of JOBS.filter(j => j.task && j.at === 'both')) assert.match(page, new RegExp(`<option value="${j.mode}"`), j.id);
  for (const j of JOBS.filter(j => j.open?.phone)) assert.match(page, new RegExp(`id="view-${j.open.phone.slice(1).split('/')[0]}"`), j.id);
});
test('ready follows the PC: on, off, only there, and what is still missing', () => {
  assert.equal(tone('essay', live()), 'on'); assert.equal(tone('essay', live('off')), 'wait'); assert.equal(tone('notes', live('off')), 'on');
  assert.equal(tone('data', live()), 'on'); assert.equal(tone('data', live('on', [], 'phone', false)), 'pc', 'a PC that takes no files from the phone yet'); assert.equal(tone('make', live('on', [], 'phone', false)), 'off'); assert.equal(tone('make', live()), 'on'); assert.equal(tone('data', live('on', [], 'pc')), 'on'); assert.equal(tone('videos', live('off')), 'wait');
  assert.equal(tone('experiment', live('on', ['github', 'sandbox'])), 'off'); assert.equal(tone('experiment', live('on', null)), 'off', 'unknown is not ready');
  assert.deepEqual(ready(JOBS.find(j => j.id === 'experiment'), live('on', ['sandbox'])).missing, ['sandbox']); assert.equal(tone('experiment', live()), 'pc');
  assert.equal(tone('essay', live('on', ['programs'])), 'off', 'no AI on the PC'); assert.equal(tone('briefing', live('on', ['programs'])), 'on');
});
test('nothing personal or outside is written in the public file', () => {
  const text = readFileSync(new URL('../docs/neo/guide.js', import.meta.url), 'utf8');
  assert.deepEqual(text.match(/https?:\/\/[^'"\s]+/g), ['http://www.w3.org/2000/svg']); assert.doesNotMatch(text, /영주|github_pat|@[\w.]+\.\w+/);
  assert.equal(LATER.length, 6);
});
