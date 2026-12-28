// The prep space moving into NEO: made-up pages, a made-up key and a pretend private repository.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, webcrypto as wc } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { prepStore, unlock, safePath, readRecords, addExtra, to64 } from '../docs/neo/prep-store.js';
import { github } from './fake-github.mjs';

const OWN = await wc.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']);
const DOOR = { v: 1, key: await wc.subtle.exportKey('jwk', OWN.privateKey) }, KEY = new Uint8Array(32).fill(7);
async function lock(text) {
  const raw = gzipSync(text), iv = wc.getRandomValues(new Uint8Array(12)), aes = await wc.subtle.importKey('raw', KEY, 'AES-GCM', false, ['encrypt']);
  return JSON.stringify({ iv: to64(iv), gz: 1, ct: to64(new Uint8Array(await wc.subtle.encrypt({ name: 'AES-GCM', iv }, aes, raw))) });
}
const PAGES = { 'index.html': '<p>면접 답변</p>', 'lab/index.html': '<p>실험실</p>', 'search.enc.json': '{"a":[1]}', 'notes/py-01.html': '<p>노트 ' + '가'.repeat(5000) + '</p>' };
async function edition(version, pages = PAGES) {
  const files = {}, locked = {}, wrap = to64(new Uint8Array(await wc.subtle.encrypt({ name: 'RSA-OAEP' }, OWN.publicKey, KEY)));
  for (const [p, t] of Object.entries(pages)) { files[p] = createHmac('sha256', KEY).update(t).digest('hex').slice(0, 32); locked[p] = await lock(t); }
  return { site: { version, built_at: '2026-12-28T00:00:00+00:00', wrap, files }, locked };
}
async function ready(options) { const gh = github(options); await gh.put('prep-door', 'door.json', DOOR); gh.log.length = 0; return gh; }
const text = d => new TextDecoder().decode(d);

test('every locked page arrives in the private store and reads back the same', async () => {
  const gh = await ready(), store = prepStore(gh.repo), { site, locked } = await edition('v1'), steps = [];
  assert.equal(await store.edition(), null);
  const moved = await store.moveIn(site, async p => locked[p], (i, n) => steps.push(`${i}/${n}`), 0);
  assert.deepEqual(Object.keys(moved.files).sort(), Object.keys(PAGES).sort());
  assert.equal(steps.at(-1), '4/4');
  const again = await store.edition();
  for (const p of Object.keys(PAGES)) assert.equal(text(await store.page(again.files[p])), PAGES[p]);
  assert(!JSON.stringify(again).includes(site.wrap) && !('key' in again));
});
test('a later edition moves by itself and fetches only what changed', async () => {
  const gh = await ready(), store = prepStore(gh.repo), one = await edition('v1');
  await store.moveIn(one.site, async p => one.locked[p], undefined, 0);
  const two = await edition('v2', { ...PAGES, 'index.html': '<p>새 질문</p>' }), asked = [];
  const now = await store.moveIn(two.site, async p => { asked.push(p); return two.locked[p]; }, undefined, 0);
  assert.deepEqual(asked, ['index.html']);
  assert.equal(now.version, 'v2');
  assert.equal(text(await store.page(now.files['index.html'])), '<p>새 질문</p>');
  assert.equal(text(await store.page(now.files['notes/py-01.html'])), PAGES['notes/py-01.html']);
});
test('a wrong key, a damaged answer or a public repository moves nothing', async () => {
  const { site, locked } = await edition('v1');
  const other = await wc.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['decrypt', 'encrypt']);
  const wrong = github(); await wrong.put('prep-door', 'door.json', { v: 1, key: await wc.subtle.exportKey('jwk', other.privateKey) });
  const none = github(), spoilt = await ready({ spoil: true }), open = await ready({ isPrivate: false });
  for (const gh of [wrong, none, spoilt, open]) { await assert.rejects(prepStore(gh.repo).moveIn(site, async p => locked[p], undefined, 0)); assert(!gh.refs.has('prep')); }
  assert.deepEqual(open.log, []);
  await assert.rejects(prepStore(open.repo).keep('phone-abcdefabcdef', { v: 1, state: {} })); assert.deepEqual(open.log, []);
});
test('only plain page names are accepted', () => {
  for (const p of ['index.html', 'notes/py-01.html', 'search.enc.json']) assert(safePath(p), p);
  for (const p of ['../index.html', '/index.html', 'notes/../x.html', 'a/b/c.html', 'sw.js', 'https://x.html', '']) assert(!safePath(p), p);
});
test('each device keeps its own record file, also when two save at once', async () => {
  const gh = await ready(), store = prepStore(gh.repo), a = { v: 1, state: { q: { a: 1 } } }, b = { v: 1, state: { q: { b: 1 } } }, c = { v: 1, state: { q: { c: 1 } } };
  await store.keep('phone-aaaaaaaaaaaa', a);
  gh.raceOnce(() => store.keep('pc-bbbbbbbbbbbb', b));
  await store.keep('phone-cccccccccccc', c);
  assert.deepEqual(Object.keys(gh.files('prep-records')).sort(), ['records/pc-bbbbbbbbbbbb.json', 'records/phone-aaaaaaaaaaaa.json', 'records/phone-cccccccccccc.json']);
  assert.deepEqual((await store.others('phone-aaaaaaaaaaaa')).map(r => r.state), [b.state, c.state]);
});
test('the records of this browser go whole, and nothing already here is overwritten', () => {
  const m = new Map([['interview-app-v1', '{"q":{"q1":{"b":2}}}'], ['study-app-v1', '{"read":{"py":1}}'], ['ez:py-01', '3'], ['neo.key', 'secret'], ['algo-github-settings-v1', 'secret'], ['study-key:x', 'secret']]);
  const storage = { get length() { return m.size; }, key: i => [...m.keys()][i], getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const r = readRecords(storage);
  assert.deepEqual(r, { state: { q: { q1: { b: 2 } }, study: { read: { py: 1 } } }, extra: { 'ez:py-01': '3' } });
  assert(!JSON.stringify(r).includes('secret'));
  addExtra({ 'ez:py-01': '9', 'ez:sql-02': '1', 'neo.key': 'x' }, storage);
  assert.equal(m.get('ez:py-01'), '3'); assert.equal(m.get('ez:sql-02'), '1'); assert.equal(m.get('neo.key'), 'secret');
});
test('a move cut short goes on from what already arrived', async () => {
  const gh = await ready(), store = prepStore(gh.repo), { site, locked } = await edition('v1'), asked = [];
  let kept = {}; const memo = { read: () => kept, write: v => { kept = structuredClone(v); } };
  await assert.rejects(store.moveIn(site, async p => { if (p === 'notes/py-01.html') throw new Error('화면이 꺼짐'); return locked[p]; }, undefined, 0, memo));
  assert(!gh.refs.has('prep')); assert.equal(Object.keys(kept).length, 3);
  const now = await store.moveIn(site, async p => { asked.push(p); return locked[p]; }, undefined, 0, memo);
  assert.deepEqual(asked, ['notes/py-01.html']); assert.deepEqual(kept, {});
  for (const p of Object.keys(PAGES)) assert.equal(text(await store.page(now.files[p])), PAGES[p]);
});
test('unlock refuses a page with nothing locked in it', async () => { await assert.rejects(unlock('<html></html>', KEY)); });
