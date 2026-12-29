// Serves docs/ with a pretend GitHub beside it, so the phone page can be opened in any browser with made-up records.
// /<case>/neo/ is the page, /<case>/api/ its GitHub. Only the address of the API, the page's own policy and the folder of the prep space are changed on the way.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { extname, join, normalize } from 'node:path';
import { records } from './neo-phone-fixture.mjs';
import { github } from './fake-github.mjs';
import { pack, digest, to64 } from '../docs/neo/prep-store.js';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.json': 'application/json' };
export const CASES = {
  normal: {}, practice: { practice: true }, files: { files: true }, slowfiles: { files: true, blobFail: true }, period: {}, plans: { plans: true }, asks: { asks: 'guess' }, askswait: { asks: 'wait' }, asksoff: { asks: 'wait', on: false, seen: 7200 }, plansoff: { plans: true, on: false, seen: 7200 }, alerts: {}, alertsoff: { on: false, seen: 7200 }, noalerts: { alerts: false }, busy: { lab: 'busy' }, oldpc: { lab: 'old' }, off: { on: false, seen: 7200 }, lost: { seen: 3000 }, empty: { missing: true }, nodesk: { nodesk: true }, slow: { wait: 2500 },
  expired: { fail: 401, after: 14 }, dropped: { fail: 502, after: 14 }, badkey: { fail: 401 }, blocked: { fail: 403 }, down: { fail: 502 }, public: { public: true },
};
// The prep space as a private store holds it once it has moved in (the move itself: neo-prep-browser.mjs). One made-up tool page.
const TOOL = '<!doctype html><html lang="ko"><meta charset="utf-8"><title>지어낸 도구</title><header class="top">지어낸 머리글</header><main id="app"><h1>지어낸 문제</h1><input id="answer" aria-label="답"></main></html>';
async function prepSpace() {
  const gh = github(), page = new TextEncoder().encode(TOOL), { sha } = await gh.repo.call('/git/blobs', { method: 'POST', body: { content: to64(await pack(page)) } });
  await gh.put('prep', 'edition.json', { v: 1, version: 'made-up', built_at: '2026-12-28T00:00:00+00:00', files: { 'index.html': { sha: await digest(page), blob: sha, size: page.length, mark: 'made-up' } } });
  return gh;
}
export function serve(root, port = 0) {
  const seen = new Map(), prep = prepSpace();
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x'), [, name, ...rest] = url.pathname.split('/'), path = rest.join('/'), how = CASES[name];
    const send = (status, body, type = 'application/json') => { res.writeHead(status, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store' }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
    if (!how) return send(404, 'no such case', 'text/plain');
    if (path.startsWith('api/')) {
      const box = seen.get(name) || { calls: [], put: [], live: true }; seen.set(name, box);
      const tail = path.slice(4).replace('repos/0Ju12/neo-data', '').replace(/^\//, ''), ref = url.searchParams.get('ref') || '';
      let body = ''; for await (const part of req) body += part;
      box.calls.push(req.method + ' ' + tail + (ref ? '?' + ref : ''));
      if (how.wait) await new Promise(r => setTimeout(r, how.wait));
      if (how.fail && box.calls.length > (how.after || 0)) return send(how.fail, { message: 'no' });
      if (!tail) return send(200, { private: !how.public, permissions: { push: true } });
      if (how.practice && (tail.startsWith('git/') || ref.startsWith('prep'))) {
        try { return send(200, await (await prep).repo.call('/' + tail + (ref ? '?ref=' + ref : ''), { method: req.method, body: body ? JSON.parse(body) : undefined })); } catch (e) { return send(e.status || 500, {}); }
      }
      if (tail.startsWith('git/')) {                                        // files from the phone: blobs, a tree, a commit, a branch
        const sent = body ? JSON.parse(body) : {};
        if (tail === 'git/blobs') { const raw = Buffer.from(sent.content, 'base64'); (box.blobs ||= []).push(raw); if (how.blobFail && box.blobs.length === 1) return send(502, {}); return send(201, { sha: createHash('sha1').update(`blob ${raw.length}\0`).update(raw).digest('hex') }); }
        if (tail === 'git/refs') { (box.refs ||= []).push(sent.ref); return send(201, {}); }
        return send(201, { sha: 'c'.repeat(40) });
      }
      const data = records(Date.now(), how), file = decodeURIComponent(tail.replace('contents/', ''));
      if (req.method === 'PUT') { box.put.push(file); (box.sent ||= []).push(JSON.parse(Buffer.from(JSON.parse(body).content, 'base64'))); if (file.startsWith('requests/period-')) (box.periods ||= []).push(JSON.parse(Buffer.from(JSON.parse(body).content, 'base64'))); if (/^requests\/(push|apply)-/.test(file)) (box.small ||= []).push(JSON.parse(Buffer.from(JSON.parse(body).content, 'base64'))); return send(201, {}); }
      if (file === 'requests') return send(200, box.put.map(f => ({ type: 'file', name: f.split('/').pop() })));
      if (how.missing) return send(404, {});
      if (ref === 'state') {
        // A period is taken by the second look after it arrived, as a PC that polls every 20 seconds does.
        if (file === 'state.json') { for (const p of data.state.pc.on ? box.periods || [] : []) if ((p.looks = (p.looks || 0) + 1) > 1) data.state.requests.unshift({ id: p.id, job: null, error: p.source === 'github' && p.days === 90 ? '기간 형식을 확인해 주세요.' : '', stamp: '' }); if (data.state.pc.on && data.state.alerts) for (const s of box.small || []) if ((s.looks = (s.looks || 0) + 1) > 1) {
            const phones = new Set(data.state.alerts.phones), app = data.state.applications.find(a => a.name === s.name);
            if (s.act === 'on') phones.add(s.device); if (s.act === 'off') phones.delete(s.device); if (app) Object.assign(app, { sent: s.act === 'sent', stage: s.act === 'sent' ? '지원' : '준비 중' });
            data.state.alerts.phones = [...phones]; data.state.requests.unshift({ id: s.id, job: null, error: '', stamp: '' });
          }
          for (const s of data.state.later && data.state.pc.on ? (box.sent || []).filter(r => String(r.id).startsWith('later-')) : []) {      // as later.py takes them
            const view = data.state.later, no = s.act === 'add' && s.text.includes('거절');
            if (s.act === 'add' && !no) view.items.push({ ...s, next: '', job: null }); if (s.act === 'off') view.items = view.items.filter(x => x.id !== s.item); if (s.ring) view.rings = view.rings.filter(r => r.id !== s.ring);
            data.state.requests.unshift({ id: s.id, job: null, error: no ? '예약한 시간이 한참 지나서 PC가 받지 않았어요. 다시 예약해 주세요.' : '', stamp: '' });
          }
          return send(200, data.state); }
        for (const p of box.periods || []) if (p.looks > 1 && data.desk.collect && p.source === 'youtube') data.desk.collect.youtube.choice = p.days ? { days: p.days } : { start: p.start, end: p.end };
        if (file === 'desk.json') return how.nodesk ? send(404, {}) : send(200, data.desk);
        if (file === 'search.json') return send(200, data.search);
        if (/^files\/\d+\.(pptx|docx|xlsx)$/.test(file)) return file.startsWith('files/7.') ? send(200, Buffer.from('PK made-up file'), 'application/octet-stream') : send(404, {});
        const job = file.match(/^jobs\/(\d+)\.json$/); if (job && data.results[job[1]]) return send(200, data.results[job[1]]);
      }
      if (ref === 'career-briefing') return send(200, data.career);
      if (ref === 'haewon') { if (file === 'inbox') return send(200, Object.keys(data.handed).map(n => ({ type: 'file', name: n + '.json', sha: 'b'.repeat(40), size: 300 }))); const one = data.handed[file.replace(/^inbox\/|\.json$/g, '')]; if (one) return send(200, one); }
      return send(404, {});
    }
    try {
      const file = normalize(path || 'index.html') + (path.endsWith('/') ? 'index.html' : '');
      if (file.startsWith('..')) throw 0;
      let body = await readFile(join(root, file));
      if (file.startsWith('neo/') && /\.(js|html)$/.test(file)) body = body.toString().replaceAll('https://api.github.com/repos', `/${name}/api/repos`).replace('connect-src https://api.github.com', "connect-src 'self'").replace("HOME = '/prep/'", `HOME = '/${name}/prep/'`);
      send(200, body, TYPES[extname(file)] || 'application/octet-stream');
    } catch { send(404, 'none', 'text/plain'); }
  });
  return new Promise(done => server.listen(port, '127.0.0.1', () => done({ url: `http://127.0.0.1:${server.address().port}`, seen, close: () => server.close() })));
}
