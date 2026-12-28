// 준비 공간의 집: 비공개 저장소 neo-data. 내용은 `prep` 브랜치, 연습 기록은 `prep-records` 브랜치에 기기마다 파일 하나.
// 비밀번호는 없음. 배포 빌드가 내용을 잠근 열쇠를 네오의 공개키로 다시 잠가 두고, 짝이 되는 개인키는 비공개 저장소의
// `prep-door` 브랜치에만 있음. 그래서 네오가 연결된 기기만 새 판을 풀어 옮길 수 있음.
const DOOR = 'prep-door', CONTENT = 'prep', RECORDS = 'prep-records', LIST = 'edition.json';
export const BOX = 'neo-prep', HOME = '/prep/';
const wait = ms => new Promise(r => setTimeout(r, ms));
const encoder = new TextEncoder(), decoder = new TextDecoder();
export const bytes64 = text => Uint8Array.from(atob(text.replace(/\s/g, '')), c => c.charCodeAt(0));
export function to64(data) { let s = ''; for (let i = 0; i < data.length; i += 0x8000) s += String.fromCharCode(...data.subarray(i, i + 0x8000)); return btoa(s); }
const hex = buffer => [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('');
const through = async (data, stream) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer());
export const pack = data => through(data, new CompressionStream('gzip'));
export const unpack = data => through(data, new DecompressionStream('gzip'));
export const digest = async data => hex(await crypto.subtle.digest('SHA-256', data));
/* The name git itself gives a file. GitHub answering with the same name proves it holds these very bytes. */
export async function gitName(data) {
  const head = encoder.encode(`blob ${data.length}\0`), all = new Uint8Array(head.length + data.length);
  all.set(head); all.set(data, head.length);
  return hex(await crypto.subtle.digest('SHA-1', all));
}
export const safePath = p => typeof p === 'string' && /^(?:[a-z]{1,12}\/)?[A-Za-z0-9_.-]{1,90}\.(?:html|json)$/.test(p) && !p.includes('..');
/* Opens one box of the published edition. A wrong key, or one changed byte, throws. */
export async function unlock(text, key) {
  const box = JSON.parse(text), aes = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt']);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes64(box.iv) }, aes, bytes64(box.ct)));
  return box.gz ? unpack(plain) : plain;
}

/* repo = {check, call}: calls inside the private repository only (core.js hub). */
export function prepStore(repo) {
  const head = async branch => (await repo.call('/git/ref/heads/' + branch, { none: null }))?.object?.sha || '';
  /* Adds or replaces files on a branch in one commit and keeps every other file and the whole history. */
  async function commit(branch, entries, message) {
    for (let turn = 0; ; turn++) {
      const parent = await head(branch);
      const base = parent ? (await repo.call('/git/commits/' + parent)).tree.sha : undefined;
      const tree = await repo.call('/git/trees', { method: 'POST', body: { ...(base ? { base_tree: base } : {}), tree: entries.map(e => ({ mode: '100644', type: 'blob', ...e })) } });
      if (tree.sha === base) return;
      const made = await repo.call('/git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: parent ? [parent] : [] } });
      try {
        if (parent) await repo.call('/git/refs/heads/' + branch, { method: 'PATCH', body: { sha: made.sha, force: false } });
        else await repo.call('/git/refs', { method: 'POST', body: { ref: 'refs/heads/' + branch, sha: made.sha } });
        return;
      } catch (e) { if (turn >= 3 || ![409, 422].includes(e.status)) throw e; await wait(400 * (turn + 1)); }  // another device was first
    }
  }
  async function blob(sha) { return bytes64((await repo.call('/git/blobs/' + sha)).content); }
  async function put(data) {
    const mine = await gitName(data), sent = await repo.call('/git/blobs', { method: 'POST', body: { content: to64(data), encoding: 'base64' } });
    if (sent.sha !== mine) throw new Error('저장된 파일이 보낸 것과 달라요.');
    return mine;
  }
  const shape = m => m && m.v === 1 && typeof m.version === 'string' && m.files && typeof m.files === 'object' && Object.keys(m.files).every(safePath) ? m : null;
  return {
    edition: async () => { await repo.check(); return shape(await repo.call(`/contents/${LIST}?ref=${CONTENT}`, { raw: true, none: null })); },
    async page(info) {
      const plain = await unpack(await blob(info.blob));
      if (await digest(plain) !== info.sha) throw new Error('받은 파일이 목록과 달라요.');
      return plain;
    },
    /* Moves one published edition in: opens every box on this device, stores it, checks each one arrived. */
    async moveIn(site, fetchText, say = () => {}, pace = 700, memo = { read: () => ({}), write: () => {} }) {
      await repo.check();
      const door = await repo.call(`/contents/door.json?ref=${DOOR}`, { raw: true, none: null });
      if (door?.v !== 1) throw new Error('네오의 열쇠를 찾지 못했어요.');
      const own = await crypto.subtle.importKey('jwk', door.key, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
      const key = new Uint8Array(await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, own, bytes64(site.wrap)));
      const paths = Object.keys(site.files), done = memo.read();
      if (!paths.every(safePath) || !paths.includes('index.html')) throw new Error('옮길 목록이 이상해요.');
      const old = shape(await repo.call(`/contents/${LIST}?ref=${CONTENT}`, { raw: true, none: null })), files = {}, entries = [];
      for (const [i, path] of paths.entries()) {
        say(i, paths.length);
        const had = old?.files[path], mark = site.files[path], sent = done[path];
        if (had && mark && had.mark === mark) { files[path] = had; continue; }     // the same page as last time: nothing to download
        if (sent && sent.mark === mark) { files[path] = sent; entries.push({ path: `content/${path}.gz`, sha: sent.blob }); continue; }  // arrived before a break
        const plain = await unlock(await fetchText(path), key), name = await put(await pack(plain));
        files[path] = { sha: await digest(plain), blob: name, size: plain.length, mark };
        entries.push({ path: `content/${path}.gz`, sha: name });
        done[path] = files[path]; memo.write(done);
        await wait(pace);                      // GitHub asks for no more than about 80 writes a minute
      }
      const list = { v: 1, version: site.version, built_at: site.built_at, moved_at: new Date().toISOString(), files };
      entries.push({ path: LIST, content: JSON.stringify(list, null, 1) });
      try { await commit(CONTENT, entries, old ? '준비 공간 새 판' : '준비 공간을 네오로 옮김'); }
      finally { memo.write({}); }                    // a remembered file GitHub no longer has must not block the next try
      const now = shape(await repo.call(`/contents/${LIST}?ref=${CONTENT}`, { raw: true, none: null }));
      if (!now || paths.some(p => now.files[p]?.sha !== files[p].sha)) throw new Error('옮긴 목록을 다시 읽으니 달라요.');
      say(paths.length, paths.length);
      return now;
    },
    /* Every other device's latest records. */
    async others(device) {
      await repo.check();
      const list = await repo.call(`/contents/records?ref=${RECORDS}`, { none: [] }), found = [];
      for (const f of (Array.isArray(list) ? list : []).filter(f => f.type === 'file' && /^[a-z]{2,5}-[a-z0-9]{6,32}\.json$/.test(f.name) && f.name !== device + '.json').slice(0, 12)) {
        const data = JSON.parse(decoder.decode(await blob(f.sha)));
        if (data?.v === 1 && data.state && typeof data.state === 'object') found.push(data);
      }
      return found;
    },
    async keep(device, record) {
      await repo.check();
      const text = JSON.stringify(record), entry = `records/${device}.json`;
      await commit(RECORDS, [{ path: entry, sha: await put(encoder.encode(text)) }], '연습 기록 저장');
    },
  };
}

/* What this device holds. The pages sit in the browser's own cache, where prep/sw.js reads them. */
export const shelf = {
  async has() { const kept = await (await caches.open(BOX)).match(HOME + LIST); return kept ? kept.json() : null; },
  async fill(store, edition, say = () => {}) {
    const box = await caches.open(BOX), had = await this.has(), paths = Object.keys(edition.files);
    for (const [i, path] of paths.entries()) {
      say(i, paths.length);
      if (had?.files[path]?.sha === edition.files[path].sha && await box.match(HOME + path)) continue;
      const type = path.endsWith('.json') ? 'application/json' : 'text/html; charset=utf-8';
      await box.put(HOME + path, new Response(await store.page(edition.files[path]), { headers: { 'Content-Type': type } }));
    }
    // The list goes last: half a delivery never counts as the whole.
    await box.put(HOME + LIST, new Response(JSON.stringify(edition), { headers: { 'Content-Type': 'application/json' } }));
    await box.put(HOME + 'version.json', new Response(JSON.stringify({ version: edition.version, built_at: edition.built_at }), { headers: { 'Content-Type': 'application/json' } }));
    say(paths.length, paths.length);
  },
  clear: () => caches.delete(BOX),
};

/* The records of this browser: the two practice records, card marks in the lecture notes, and papers NEO handed over. */
const MAIN = 'interview-app-v1', STUDY = 'study-app-v1', EXTRA = /^(?:ez:[\w.-]{1,90}|prep-haewon-inbox)$/;
export function readRecords(storage = localStorage) {
  let state; try { state = JSON.parse(storage.getItem(MAIN)); } catch { return null; }
  if (!state || typeof state !== 'object') state = null;
  let study = null; try { study = JSON.parse(storage.getItem(STUDY)); } catch { /* unreadable: keep what can be read */ }
  const extra = {};
  for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (EXTRA.test(k)) extra[k] = storage.getItem(k); }
  if (!state && !study) return null;
  return { state: { ...(state || {}), ...(study ? { study } : {}) }, extra };
}
/* Marks this browser lacks are added; what it already has is never overwritten. */
export function addExtra(extra, storage = localStorage) {
  for (const [k, v] of Object.entries(extra || {})) if (EXTRA.test(k) && typeof v === 'string' && storage.getItem(k) === null) storage.setItem(k, v);
}
