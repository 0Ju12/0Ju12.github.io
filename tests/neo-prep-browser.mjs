// The whole move in a real browser at phone size, with made-up pages and a pretend GitHub: NEO's key alone, no
// password anywhere. python tests/render_prep_move_fixture.py first.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { github } from './fake-github.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(import.meta.dirname || path.dirname(new URL(import.meta.url).pathname), '../work/prep-move');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
let edition = 'box', closed = false; const asked = [];
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  asked.push(p);
  if (p.startsWith('/prep/box/')) p = closed ? '/none' : '/prep/' + edition + p.slice(9);
  fs.readFile(path.join(ROOT, p), (e, data) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(data || ''); });
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const gh = github(); await gh.put('prep-door', 'door.json', JSON.parse(fs.readFileSync(path.join(ROOT, 'door.json'), 'utf8')));
const site = `http://localhost:${server.address().port}`, KEY = 'github_pat_' + 'A'.repeat(30);
const browser = await chromium.launch();
async function phone(colorScheme = 'light') {
  const context = await browser.newContext({ colorScheme, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const errors = [];
  await context.route('https://api.github.com/**', async route => {
    const q = route.request(), url = new URL(q.url()), rel = url.pathname.replace('/repos/0Ju12/neo-data', '') + (url.search || '');
    const send = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (rel === '') return send(200, { private: true, permissions: { push: true } });
    try { send(200, await gh.repo.call(rel, { method: q.method(), body: q.postData() ? JSON.parse(q.postData()) : undefined })); } catch (e) { send(e.status || 500, {}); }
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  const connect = async () => { await page.goto(site + '/neo/index.html'); await page.fill('#key', KEY); await page.locator('#key-form button').click(); await page.waitForSelector('#app:not([hidden])'); };
  const tool = async (hash, wanted) => { await page.evaluate(h => { location.hash = h; }, hash); const f = page.frameLocator('#practice-frame'); await f.locator(wanted).first().waitFor({ timeout: 30000 }); return f; };
  return { context, page, errors, connect, tool };
}
const until = async (page, check, why) => { for (let i = 0; i < 60; i++) { if (await page.evaluate(check)) return; await page.waitForTimeout(500); } throw new Error('기다려도 되지 않음: ' + why); };
const shot = async (p, name) => {
  await p.screenshot({ path: path.join(ROOT, name + '.png') });
  // The same picture, small, in the log: made-up data only, and readable without downloading the artifact.
  console.log(`PICTURE ${name} ` + (await p.screenshot({ type: 'jpeg', quality: 45, scale: 'css' })).toString('base64'));
};
const T = Date.now(), old = { v: 1, q: { q1: { b: 2, n: 2, ok: 1, s: 'ok', due: '2026-12-01', ts: 5 } }, memo: { q1: '메모' }, defense: { 'demo:0': { answer: '예전 답', note: '', rating: '설명 가능', ts: 5 } }, essay: { e1: { t: '자소서 글', ts: 7 } }, updatedAt: T, resetAt: 0 };
try {
  // 1. The phone that has the records opens the old address: it leads to NEO, and nothing opens before NEO is connected.
  const a = await phone();
  await a.page.goto(site + '/study/index.html#/deep'); await a.page.waitForURL(/\/neo\/index\.html#prep\/t\/deep/);
  await a.page.waitForSelector('#setup:not([hidden])'); assert.equal(await a.page.locator('#practice-frame').count(), 0);
  assert.equal(await a.page.locator('input[type=password]:not(#key)').count(), 0); await shot(a.page, '1-old-address');
  await a.page.evaluate(([o]) => { localStorage.setItem('interview-app-v1', JSON.stringify(o)); localStorage.setItem('ez:py-01', '2'); }, [old]);
  // Connecting is all it takes. The phone is put away half way through, then opened again.
  let cut = true; await a.context.route('**/prep/box/notes/sql-01.html.json', r => cut ? r.abort() : r.continue());
  await a.page.goto('about:blank'); await a.connect();
  await a.page.evaluate(() => { location.hash = '#prep/t/deep'; }); await a.page.getByText('준비를 다시 열면 이어서 해요').waitFor({ timeout: 30000 });
  cut = false; asked.length = 0; await a.page.reload();
  await a.page.getByText(/다 옮겼어요. 파일 5개/).waitFor({ timeout: 60000 });
  assert(!asked.includes('/prep/box/notes/py-01.html.json'), 'a page that had arrived was fetched again');
  let f = await a.tool('#prep/t/deep', '.deep-i'); await shot(a.page, '2-moved');
  // 2. Writing an answer: it is in the private store, beside everything older.
  f = await a.tool('#prep/t/deep/dp-split', '#dv-answer');
  await f.locator('#dv-answer').fill('네오에서 쓴 답');
  await a.page.waitForTimeout(2500);
  await a.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await a.page.waitForTimeout(1500);
  const names = Object.keys(gh.files('prep-records')); assert.equal(names.length, 1);
  const kept = JSON.parse(new TextDecoder().decode(gh.blobs.get(gh.files('prep-records')[names[0]])));
  assert.equal(kept.state.defense['deep-dp-split:0'].answer, '네오에서 쓴 답'); assert.equal(kept.state.defense['demo:0'].answer, '예전 답');
  assert.equal(kept.state.essay.e1.t, '자소서 글'); assert.equal(kept.state.memo.q1, '메모'); assert.equal(kept.extra['ez:py-01'], '2');
  assert(!JSON.stringify(kept).includes(KEY));
  // 3. A new phone, the published boxes gone: NEO's key alone opens everything, records included.
  closed = true;
  const b = await phone('dark'); await b.connect();
  f = await b.tool('#prep/t/deep/dp-split', '#dv-answer');
  await b.page.waitForFunction(() => JSON.parse(localStorage.getItem('interview-app-v1') || '{}').essay?.e1?.t === '자소서 글', null, { timeout: 20000 });
  assert.equal(await f.locator('#dv-answer').inputValue(), '네오에서 쓴 답'); assert.equal(await f.locator('#pw').count(), 0); await shot(b.page, '3-new-phone');
  // A lecture note and the lab open from NEO's copy too.
  const inner = b.page.frames().find(x => x.url().includes('/prep/'));
  await inner.goto(site + '/prep/notes/py-01.html'); assert.equal(await inner.locator('h1').innerText(), '첫 판 노트');
  await inner.goto(site + '/prep/lab/index.html'); assert.equal(await inner.locator('#pw').count(), 0);
  await inner.waitForURL(/#\/algo/);                 // opened alone, the lab leads back to its tool, inside NEO's copy
  assert(inner.url().startsWith(site + '/prep/index.html')); assert(asked.includes('/study/lab/app.js'));
  // 4. A later edition comes by itself.
  closed = false; edition = 'box-next'; asked.length = 0;
  await b.page.reload(); f = await b.tool('#prep/t/deep', '.deep-i');
  await until(b.page, async () => (await (await caches.open('neo-prep')).match('/prep/version.json').then(r => r.json())).version === 'fixture-v2', '다음 판');
  assert(!asked.includes('/prep/box/notes/sql-01.html.json'), 'an unchanged note was fetched again');
  assert(asked.includes('/prep/box/notes/py-01.html.json'));
  // 5. Offline, the phone still opens it.
  await b.context.setOffline(true); await b.page.evaluate(() => { location.hash = '#prep/t/mock'; });
  await b.page.frameLocator('#practice-frame').locator('#app').waitFor(); await b.context.setOffline(false);
  // 6. Disconnecting takes the content off the phone; the records stay.
  await b.page.evaluate(() => { location.hash = '#home'; }); b.page.on('dialog', d => d.accept());
  await b.page.locator('#forget').click(); await b.page.waitForSelector('#setup:not([hidden])');
  await until(b.page, async () => !(await caches.has('neo-prep')), '내용 지우기');
  assert.equal(await b.page.evaluate(() => JSON.parse(localStorage.getItem('interview-app-v1')).essay.e1.t), '자소서 글');
  const c = await b.context.newPage(); await c.goto(site + '/prep/index.html'); assert.match(await c.locator('h1').innerText(), /준비 공간은 네오에 있어요/);
  assert.deepEqual([...a.errors, ...b.errors], []);
  console.log('준비 공간 이동: 6단계 통과');
} catch (e) { console.error(e); for (const [i, x] of browser.contexts().entries()) for (const p of x.pages()) await p.screenshot({ path: path.join(ROOT, `failed-${i}.png`) }).catch(() => {}); process.exitCode = 1; }
await browser.close(); server.close();
