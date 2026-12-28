// The phone page's rules, without any page: requests, the PC's state, GitHub calls. Tested in tests/neo-phone.test.mjs.
export const REPO = '0Ju12/neo-data';
export const QUIET = 720;            // seconds without a sign from the PC (phone_bridge.QUIET)
export const MAX_TASK = 12000;
const API = 'https://api.github.com/repos/' + REPO;

export class HubError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function explain(status) {
  if (status === 0) return '인터넷 연결을 확인해 주세요.';
  if (status === 401) return '접속 키가 만료됐거나 지워졌어요. 새 키를 넣어 주세요.';
  if (status === 403 || status === 429) return 'GitHub가 잠시 요청을 막았어요. 조금 뒤에 다시 열어 주세요.';
  if (status === 404) return 'neo-data 저장소를 열 수 없어요. 키를 만들 때 그 저장소를 골랐는지 확인해 주세요.';
  return 'GitHub가 응답하지 않아요(' + status + '). 조금 뒤에 다시 시도해 주세요.';
}

export function hub(key, fetcher = (...a) => fetch(...a), isCurrent = () => true) {
  // An old connection may still have an in-flight response after disconnect.
  // Do not return its data or begin another request with a retired key.
  const current = () => { if (!isCurrent()) throw new HubError(2, '이전 연결이 끝났어요.'); };
  async function call(path, { method = 'GET', body, raw = false, blob = false, none } = {}) {
    current();
    let res;
    try {
      res = await fetcher(API + path, {
        method, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { Authorization: 'Bearer ' + key, Accept: raw || blob ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    } catch { current(); throw new HubError(0, explain(0)); }
    current();
    if (res.status === 404 && none !== undefined) return none;
    if (!res.ok) throw new HubError(res.status, explain(res.status));
    const value = blob ? await res.blob() : await res.json();
    current();
    return value;
  }
  async function check() {
    const repo = await call('');
    if (repo.private !== true) throw new HubError(1, 'neo-data 저장소가 공개예요. 비공개로 바꾼 뒤 다시 연결해 주세요.');
    if (!repo.permissions?.push) throw new HubError(1, '이 키로는 요청을 보낼 수 없어요. Contents를 Read and write로 주세요.');
  }
  async function privateRead(path, options) {
    await check();
    return call(path, options);
  }
  // Files go on a branch of their own without a history, and the request names their fingerprints. The PC takes them and
  // deletes the branch, so nothing of them stays in the history of `main`. Every step can be repeated after a lost connection.
  async function bring(id, files, step) {
    const tree = [];
    for (const [n, f] of files.entries()) {
      step(n + 1, files.length);
      const made = await call('/git/blobs', { method: 'POST', body: { content: bytes64(f.bytes), encoding: 'base64' } });
      if (made.sha !== f.sha) throw new HubError(3, `${f.name}: 파일이 온전히 가지 않았어요. 다시 보내 주세요.`);
      tree.push({ path: String(n + 1), mode: '100644', type: 'blob', sha: made.sha });
    }
    const made = await call('/git/trees', { method: 'POST', body: { tree } });
    const commit = await call('/git/commits', { method: 'POST', body: { message: '폰에서 보낸 파일', tree: made.sha, parents: [] } });
    try { await call('/git/refs', { method: 'POST', body: { ref: 'refs/heads/phone-files/' + id, sha: commit.sha } }); }
    catch (e) { if (e.status !== 422) throw e; }                             // it is there from the try before
  }
  const isId = id => /^\d{1,15}$/.test(String(id));
  return {
    // Verify again on each operation, not just when the key was first entered.
    check,
    repo: { check, call },                      // prep-store.js: the prep space lives in the same private repository
    state: () => privateRead('/contents/state.json?ref=state', { raw: true, none: null }),
    search: () => privateRead('/contents/search.json?ref=state', { raw: true, none: null }),
    desk: () => privateRead('/contents/desk.json?ref=state', { raw: true, none: null }),
    async career() {
      const repo = await call('');
      if (repo.private !== true) throw new HubError(1, 'neo-data가 비공개일 때만 브리핑을 읽을 수 있어요.');
      return call('/contents/latest.json?ref=career-briefing', { raw: true, none: null });
    },
    // A finished file of a job (phone_files.py puts the newest ones beside the results).
    file: f => isId(f.id) && /^(pptx|docx|xlsx)$/.test(f.kind) ? privateRead(`/contents/files/${f.id}.${f.kind}?ref=state`, { blob: true, none: null }) : Promise.resolve(null),
    job: id => isId(id) ? privateRead(`/contents/jobs/${id}.json?ref=state`, { raw: true, none: null }) : Promise.resolve(null),
    async waiting() {
      const files = await privateRead('/contents/requests', { none: [] });
      return (Array.isArray(files) ? files : []).filter(f => f.type === 'file' && f.name.endsWith('.json')).map(f => f.name.slice(0, -5));
    },
    // 해원's entries: a short list on its own branch. An entry already read is not fetched again while its file is the same.
    async handed(known = new Map()) {
      const files = await privateRead('/contents/inbox?ref=haewon', { none: [] }), found = [];
      for (const f of (Array.isArray(files) ? files : []).filter(f => f.type === 'file' && /^hw-[a-z0-9][a-z0-9-]{4,56}\.json$/.test(f.name) && f.size <= 40000).slice(-10)) {
        const id = f.name.slice(0, -5), old = known.get(id);
        const item = old?.sha === f.sha ? old : handedItem(id, f.sha, await call(`/contents/inbox/${id}.json?ref=haewon`, { raw: true, none: null }));
        if (item) found.push(item);
      }
      return found.reverse();
    },
    // Sending the same request again (a timeout, a double tap) writes the same file name, which GitHub refuses:
    // that answer means it already arrived.
    async send(request, files = [], step = () => {}) {
      await check();
      if (files.length) await bring(request.id, files, step);
      try {
        await call(`/contents/requests/${request.id}.json`, { method: 'PUT', body: { message: '폰 요청', content: base64(JSON.stringify(request)) } });
      } catch (e) { if (e.status !== 422) throw e; }
    },
  };
}

// The same rules as haewon_link.parse on the PC: anything else in the file is ignored.
const HANDED = ['auto', 'debate', 'pair', 'claude', 'codex', 'gemini', 'research'];
export function handedItem(id, sha, data) {
  if (data?.v !== 1 || data.id !== id || typeof data.text !== 'string') return null;
  const text = data.text.trim(), mode = data.mode ?? 'auto', web = data.web ?? false;
  if (!text || text.length > 8000 || !HANDED.includes(mode) || typeof web !== 'boolean') return null;
  const title = (typeof data.title === 'string' ? data.title : '').replace(/\s+/g, ' ').trim().slice(0, 120);
  return { id, sha, title: title || text.replace(/\s+/g, ' ').slice(0, 60), text, mode, web };
}
// Entries still to decide, and those this phone has handed on. One that the PC has taken is over.
export function handedView(items, state, waiting, sent) {
  const taken = new Set((state?.requests || []).map(r => r.id)), going = new Set([...waiting, ...sent.map(s => s.id)]);
  return (items || []).filter(x => !taken.has(x.id)).map(x => ({ ...x, sent: going.has(x.id) }));
}

// What is left of each plan, as the PC last read it. A window whose reset time has passed is full again only as far as
// the PC knows later, so its old number is not shown. An older PC sends no usage at all: null.
const clockAt = seconds => korean(new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(seconds * 1000)));
export function usageView(desk, now = Date.now()) {
  if (!Array.isArray(desk?.usage)) return null;
  const rows = [];
  for (const m of desk.usage) for (const a of Array.isArray(m?.accounts) ? m.accounts : []) {
    const windows = (Array.isArray(a.windows) ? a.windows : []).filter(w => Number.isFinite(w?.used)).map(w => {
      const over = Number.isFinite(w.resets_at) && w.resets_at * 1000 <= now, left = Math.max(0, Math.min(100, Math.round(100 - w.used)));
      return { label: String(w.label || '한도'), left: over ? null : left, level: over ? '' : left <= 10 ? 'low' : left <= 30 ? 'mid' : '',
        text: over ? '갱신됐어요. PC가 곧 다시 읽어요' : Number.isFinite(w.resets_at) ? clockAt(w.resets_at) + '에 갱신' : '' };
    });
    rows.push({ id: String(m.id || ''), name: [m.name, a.name].filter(Boolean).join(' '), windows,
      note: windows.length ? '' : String(a.error || '남은 양을 읽지 못했어요.'), at: Number.isFinite(a.at) ? clockAt(a.at) + ' 기준' : '' });
  }
  return rows;
}

export function base64(text) {
  let out = '';
  for (const byte of new TextEncoder().encode(text)) out += String.fromCharCode(byte);
  return btoa(out);
}

export function bytes64(bytes) {
  let out = '';
  for (let at = 0; at < bytes.length; at += 32768) out += String.fromCharCode(...bytes.subarray(at, at + 32768));
  return btoa(out);
}

// `more`: files, make (what to get back) and parent (the job to change), only when the PC knows them.
export function newRequest(task, mode, web, id = crypto.randomUUID(), more = {}) {
  return { v: 1, id, task: task.trim().slice(0, MAX_TASK), mode, web: Boolean(web), ...more };
}

const korean = text => text.replace('AM', '오전').replace('PM', '오후');          // some browsers write AM and PM even in Korean
const clock = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const when = value => { const d = new Date(value); return Number.isNaN(d.getTime()) ? '' : korean(clock.format(d)); };
// The PC's database keeps UTC without saying so: "2026-12-24 01:02:03".
export const dbTime = value => when(String(value || '').replace(' ', 'T') + 'Z');
export function jobStatus(job){
  if(job?.asking&&job.status==='대기')return '답을 기다려요';
  if(job?.status==='대기'&&Number.isFinite(job.quota_retry_at))return '한도 갱신 대기 · 재확인 '+new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(job.quota_retry_at*1000))+' KST';
  return job?.status||'';
}

export function pcStatus(state, now = Date.now()) {
  if (!state?.pc) return { on: false, text: 'PC와 아직 연결되지 않았어요' };
  const seen = Date.parse(state.pc.seen), age = (now - seen) / 1000;
  if (state.pc.on && age < QUIET) return { on: true, text: 'PC 켜짐' };
  // No goodbye from the PC: it sleeps, lost the internet or NEO stopped. Calling that "off" would send people the wrong way.
  return { on: false, lost: state.pc.on === true, text: `${state.pc.on === true ? 'PC 소식 없음' : 'PC 꺼짐'} · ${when(seen)}부터` };
}

// Counts describe the synchronized snapshot, not the live PC when it is offline.
export function homeFocus(state, now=Date.now()) {
  const online=pcStatus(state,now).on, upcoming=state?.home?.upcoming, jobs=state?.jobs;
  const due=Array.isArray(upcoming)?upcoming.length:null;
  const active=Array.isArray(jobs)?jobs.filter(j=>j&&(['queued','running','cancelling'].includes(j.state)||
    (!j.state&&j.status&&!['완료','중단','서버 재시작으로 중단','취소됨'].includes(j.status)))).length:null;
  return {due,active,online};
}

// ---- notes: each change is one small file that the PC writes into its inbox ----
export const isNote = id => /^(note|period|push|apply|later|ask)-/.test(id);      // small changes, a period (period.js), alerts (alerts.js), plans (plans.js) and answers (questions.js) included: no job comes of them
export const MAX_NOTE = 1000;
const two = n => String(n).padStart(2, '0');
export const oneLine = text => String(text).replace(/\s+/g, ' ').trim().slice(0, MAX_NOTE);
export function newNote(act, note, changed = '', now = new Date(), id = 'note-' + crypto.randomUUID()) {
  const at = act === 'add' ? `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}:${two(now.getMinutes())}` : `${note.day} ${note.time}`;
  return { v: 1, id, act, at, text: act === 'add' ? oneLine(note.text) : note.text, new: oneLine(changed) };
}
// The PC's notes with this phone's changes that the PC has not taken yet. A change is over when the PC names its number.
export function noteView(state, waiting, mine, now = Date.now()) {
  const answers = new Map((state?.requests || []).map(r => [r.id, r])), open = [...(state?.notes?.open || [])], done = [...(state?.notes?.done || [])], refused = [], left = [];
  const take = (list, day, time, text) => { const i = list.findIndex(n => n.day === day && n.time === time && n.text === text); return i < 0 ? null : list.splice(i, 1)[0]; };
  for (const m of mine) {
    const answer = answers.get(m.id), [day, time] = m.at.split(' ');
    if (answer?.error) { refused.push({ id: m.id, text: m.act === 'edit' ? m.new : m.text, why: answer.error }); left.push(m); continue; }
    if (answer || (!m.unsent && !waiting.includes(m.id) && now - (m.sent || 0) > 864e5)) continue;
    left.push(m);
    const note = { day, time, text: m.text, pending: true, unsent: Boolean(m.unsent) };
    if (m.act === 'add') open.unshift(note);
    else if (m.act === 'done') { if (take(open, day, time, m.text)) done.unshift(note); }
    else if (m.act === 'open') { if (take(done, day, time, m.text)) open.unshift(note); }
    else { const n = open.findIndex(x => x.day === day && x.time === time && x.text === m.text); if (n >= 0) open[n] = { ...note, text: m.new }; }
  }
  return { open, done, refused, left };
}

// ---- search: every word must be there, in the title or the text. Runs on the phone, so the PC may be off ----
const plain = text => text.normalize('NFC').toLowerCase();
export function find(items, query) {
  const look = terms => items.map((item, n) => {
    item.low ??= { t: plain(item.t), x: plain(item.x) };
    let score = 0;
    for (const term of terms) {
      const title = item.low.t.includes(term), at = item.low.x.indexOf(term);
      if (!title && at < 0) return null;
      score += (title ? 5 : 0) + (at >= 0 ? 1 : 0);
    }
    return { n, item, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score || (b.item.d || '').localeCompare(a.item.d || ''));
  const terms = [...new Set(plain(query).split(/\s+/).filter(Boolean))].slice(0, 8);
  if (!terms.length) return { terms, hits: [] };
  const hits = look(terms);
  if (hits.length) return { terms, hits };
  const shorter = terms.map(t => /[가-힣]$/.test(t) && t.length > 2 ? t.slice(0, -1) : t);     // "백업을" also finds "백업"
  return { terms: shorter, hits: shorter.join() === terms.join() ? [] : look(shorter) };
}
export function marked(text, terms) {
  const low = plain(text), out = [];
  if (low.length !== text.length) return [{ text }];
  for (let at = 0; at < text.length;) {
    const next = terms.map(t => [low.indexOf(t, at), t.length]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0] || b[1] - a[1])[0];
    if (!next) { out.push({ text: text.slice(at) }); break; }
    if (next[0] > at) out.push({ text: text.slice(at, next[0]) });
    out.push({ text: text.slice(next[0], next[0] + next[1]), on: true }); at = next[0] + next[1];
  }
  return out;
}
export function snippet(text, terms, size = 110) {
  const flat = text.replace(/[*`#]+/g, '').replace(/^\s*(?:[-•]|>)\s+/gm, '').replace(/[|\s]+/g, ' ').trim(), low = plain(flat);
  const first = Math.min(...terms.map(t => low.indexOf(t)).filter(i => i >= 0), Infinity), from = first === Infinity || first < 30 ? 0 : first - 24;
  return (from ? '… ' : '') + flat.slice(from, from + size).trim() + (flat.length > from + size ? ' …' : '');
}
// How many finds each of the last twelve months holds.
export function monthsOf(hits, today) {
  const [y, m] = today.split('-').map(Number), count = new Map();
  for (const h of hits) { const key = (h.item.d || '').slice(0, 7); if (key) count.set(key, (count.get(key) || 0) + 1); }
  return Array.from({ length: 12 }, (_, i) => { const d = new Date(Date.UTC(y, m - 12 + i, 1)), key = d.toISOString().slice(0, 7); return { key, label: `${d.getUTCMonth() + 1}월`, n: count.get(key) || 0 }; });
}

// What NEO is doing, for its look and the line under it. A record that the PC left behind when it went off is not "working".
const ENDED = ['완료', '중단', '서버 재시작으로 중단', '취소됨'];
export const MODELS = ['ChatGPT', 'Claude', 'Gemini'];
export function doing(state, waiting = [], now = Date.now()) {
  const taken = new Set((state?.requests || []).map(r => r.id)), left = waiting.filter(id => !isNote(id) && !taken.has(id)).length;
  if (!pcStatus(state, now).on) return { phase: 'offline', lit: [], line: left ? `요청 ${left}개가 PC를 기다려요` : pcStatus(state, now).lost ? 'PC가 켜져 있다면 네오를 다시 열어 주세요' : state ? '요청을 남기면 PC를 켤 때 시작해요' : 'PC의 네오를 켜면 시작돼요' };
  const run = (state.jobs || []).filter(j => j.status && j.status !== '대기' && !ENDED.includes(j.status));
  if (run.length) return { phase: 'working', lit: MODELS.map((_, i) => i).filter(i => run.some(j => j.status.includes(MODELS[i]))), line: `${run[0].status}${run.length > 1 ? ` 외 ${run.length - 1}건` : ''}` };
  if (left || (state.jobs || []).some(j => j.status === '대기' && !j.asking && !Number.isFinite(j.quota_retry_at))) return { phase: 'thinking', lit: [], line: '요청을 받는 중이에요' };
  const asking = (state.jobs || []).filter(j => j.asking && j.status === '대기').length;
  if (asking) return { phase: 'idle', lit: [], line: asking > 1 ? `답을 기다리는 일이 ${asking}개 있어요` : '여쭤볼 것이 하나 있어요' };
  const held=(state.jobs||[]).filter(j=>j.status==='대기'&&Number.isFinite(j.quota_retry_at));
  if(held.length)return {phase:'idle',lit:[],line:'공식 사용량 갱신을 기다리는 업무 '+held.length+'건'};
  return { phase: 'idle', lit: [], line: '새 요청을 기다리고 있어요' };
}

// What became of each request: still waiting for the PC, taken (with its job), or refused with a reason.
export function requestList(state, waiting, sent) {
  const known = new Map((state?.requests || []).map(r => [r.id, r]));
  const jobs = new Map((state?.jobs || []).map(j => [j.id, j]));
  const ids = [...new Set([...sent.map(s => s.id), ...waiting, ...known.keys()])].filter(id => !isNote(id));
  const titles = new Map(sent.map(s => [s.id, s.title]));
  return ids.map(id => {
    const r = known.get(id), job = r && jobs.get(r.job);
    if (r?.error) return { id, title: titles.get(id) || '요청', text: r.error };
    if (r) return { id, title: job?.task || titles.get(id) || '요청', text: job ? jobStatus(job) : '접수됨', job: job?.detail ? job.id : null };
    return { id, title: titles.get(id) || '요청', text: 'PC가 켜져 있으면 곧, 꺼져 있으면 켤 때 시작해요' };
  });
}

export function dday(due, today) {
  const days = Math.round((Date.parse(due) - Date.parse(today)) / 864e5);
  return Number.isNaN(days) ? '' : days === 0 ? 'D-day' : days > 0 ? 'D-' + days : '지남';
}

const cells = row => row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
// The PC asks for key numbers, bars and steps as a small JSON block. Anything else in it stays text, as on the PC.
export function figure(text) {
  let v; try { v = JSON.parse(text); } catch { return null; }
  if (!v || typeof v.title !== 'string' || !Array.isArray(v.items) || !v.items.length || v.items.length > 12) return null;
  const pair = x => Array.isArray(x) && typeof x[0] === 'string', num = x => Number.isFinite(x[1]);
  const fits = { flow: x => typeof x === 'string', bar: x => pair(x) && num(x) && x[1] >= 0, kpi: x => pair(x) && (typeof x[1] === 'string' || num(x)) };
  return Object.hasOwn(fits, v.type) && v.items.every(fits[v.type]) ? { kind: v.type, title: v.title, items: v.items } : null;
}
// A summary is cut to a length on the PC, so its last bold or code mark can lack a partner. That one goes.
export function evenMarks(text) {
  return ['**', '`'].reduce((t, mark) => {
    const at = t.lastIndexOf(mark);
    return t.split(mark).length % 2 ? t : t.slice(0, at) + t.slice(at + mark.length);
  }, String(text || ''));
}

// Results are model text. They become plain blocks; the page builds elements from them and never inserts HTML.
export function blocks(text) {
  const out = [], lines = String(text || '').replace(/\r/g, '').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      const code = [], drawn = /^\s*```\s*neo-visual\s*$/i.test(line);
      while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]);
      out.push(drawn && figure(code.join('\n')) || { kind: 'pre', text: code.join('\n') });
    } else if (/^\s*\|.*\|\s*$/.test(line)) {
      const table = [line];
      while (i + 1 < lines.length && /^\s*\|.*\|\s*$/.test(lines[i + 1])) table.push(lines[++i]);
      const ruled = /^[\s|:-]+$/.test(table[1] || ''), rows = table.filter(r => !/^[\s|:-]+$/.test(r)).map(cells);
      if (rows.length) out.push({ kind: 'table', head: ruled ? rows[0] : null, rows: ruled ? rows.slice(1) : rows });
    } else if (/^#{1,6}\s/.test(line)) out.push({ kind: 'h', text: line.replace(/^#+\s*/, '') });
    else if (/^\s*([-*•]|\d+[.)])\s/.test(line)) {
      const last = out.at(-1), [, mark, item] = line.trim().match(/^(\S+)\s+(.*)$/) || [, '-', ''], kind = /^\d/.test(mark) ? 'ol' : 'ul';
      if (last?.kind === kind) last.items.push(item); else out.push(kind === 'ol' ? { kind, start: parseInt(mark, 10), items: [item] } : { kind, items: [item] });
    } else if (line.trim()) {
      const last = out.at(-1);
      if (last?.kind === 'p' && lines[i - 1]?.trim()) last.text += '\n' + line; else out.push({ kind: 'p', text: line });
    }
  }
  return out;
}

// Inline pieces of a line: bold, code and https links. Everything else stays text.
export function inline(text) {
  const out = [], rule = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https:\/\/[^\s)]+)\)|(https:\/\/[^\s<>)\]]+)/g;
  let at = 0;
  for (const m of text.matchAll(rule)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    if (m[1]) out.push({ tag: 'strong', text: m[1].replace(/`/g, '') });
    else if (m[2]) out.push({ tag: 'code', text: m[2] });
    else out.push({ tag: 'a', text: m[3] || m[5], href: m[4] || m[5] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

// ---- 소식 and 준비 ----------------------------------------------------------------------------------------------
const DAY = 864e5, days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const number = n => Number(n || 0).toLocaleString('ko-KR');

// The radar scope. A field is a direction, the age of a video is its distance from the middle (today) to the rim (two
// weeks and older), and the score is the size of the mark. The largest fields get a direction of their own.
export const RIM = 14, NEAR = 0.26;
export function scope(items, today, sectors = 6) {
  const count = new Map();
  for (const i of items) if (i.field !== '기타') count.set(i.field, (count.get(i.field) || 0) + 1);
  const named = [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([f]) => f);
  const fields = named.length > sectors || items.some(i => i.field === '기타') ? [...named.slice(0, sectors - 1), '기타'] : named;
  const seats = fields.map(() => 0), wide = 360 / Math.max(1, fields.length);
  const marks = items.map((item, n) => {
    const at = fields.includes(item.field) ? fields.indexOf(item.field) : fields.length - 1;
    const age = Math.min(RIM, Math.max(0, item.day ? days(item.day, today) : RIM));
    const turn = (seats[at]++ * 0.618 + 0.2) % 1;                       // spreads neighbours without overlap or chance
    return { n, sector: at, angle: -90 + wide * at + wide * (turn - 0.5) * 0.78, far: NEAR + (1 - NEAR) * age / RIM, size: item.score ? 2.6 + item.score * 0.9 : 3 };
  });
  return { fields: fields.map((name, i) => ({ name, angle: -90 + wide * i, n: seats[i] })), marks, wide };
}

export function moveText(move) {
  if (move === 'NEW') return '새로 들어옴';
  if (!move) return '';
  return move > 0 ? `${move}계단 오름` : `${-move}계단 내림`;
}

// One month, Monday first, with what happened and what is due on each day.
export function month(today, back, calendar = {}, upcoming = []) {
  const first = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1 - back, 1)), y = first.getUTCFullYear(), m = first.getUTCMonth();
  const lead = (first.getUTCDay() + 6) % 7, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells = Array.from({ length: last }, (_, i) => {
    const key = new Date(Date.UTC(y, m, i + 1)).toISOString().slice(0, 10), c = calendar[key] || {};
    const due = [...new Set([...(c.due || []), ...upcoming.filter(a => a.due === key).map(a => a.name)])];
    const done = (c.practice || 0) + (c.jobs || 0);
    return { key, day: i + 1, today: key === today, practice: c.practice || 0, jobs: c.jobs || 0, posts: c.posts || 0, due, heat: done ? Math.min(4, 1 + Math.floor(Math.log2(done))) : 0 };
  });
  return { title: `${y}년 ${m + 1}월`, lead, cells };
}
export const dayText = key => key ? `${+key.slice(5, 7)}월 ${+key.slice(8, 10)}일` : '';
export function dayLine(cell) {
  const parts = [...cell.due.map(n => n.replace(/^📅 /, '')), cell.practice && `연습 ${cell.practice}개`, cell.jobs && `업무 ${cell.jobs}건`, cell.posts && `맞춤 공고 마감 ${cell.posts}개`].filter(Boolean);
  return `${dayText(cell.key)} ${parts.length ? parts.join(', ') : '기록 없음'}`;
}

// Stages in the order an application goes through them; stages with other names follow.
const STAGES = ['관심', '지원 예정', '지원', '서류', '필기', '인적성·코테', '코딩 테스트', '면접', '최종', '최종 합격', '불합격·포기', '탈락'];
export function pipeline(apps) {
  const groups = new Map();
  for (const a of apps) { const s = a.stage || '단계 없음'; groups.set(s, [...(groups.get(s) || []), a]); }
  const place = s => { const i = STAGES.indexOf(s); return i < 0 ? STAGES.length : i; };
  return [...groups].sort((a, b) => place(a[0]) - place(b[0])).map(([stage, list]) => ({ stage, list }));
}

// The private desk's optional research field. Only canonical GitHub and YouTube URLs may be opened.
export function researchURL(value) {
  if(typeof value!=='string')return '';
  try {
    const u=new URL(value);
    if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return '';
    if(u.hostname==='github.com' && !u.search && /^\/[A-Za-z0-9-]+\/[A-Za-z0-9._-]+(?:\/(?:blob|commit)\/[0-9a-f]{40}(?:\/[^?#]+)?)?$/.test(u.pathname))return u.href;
    if(u.hostname==='www.youtube.com'&&u.pathname==='/watch'&&/^\?v=[a-zA-Z0-9_-]{11}$/.test(u.search))return u.href;
  } catch {}
  return '';
}
export function researchRows(value,source='') {
  return (Array.isArray(value?.items)?value.items:[]).filter(c=>c&&['GitHub','YouTube'].includes(c.source)&&(!source||c.source===source)&&typeof c.title==='string'&&researchURL(c.url)).slice(0,30);
}

export function crossSourceView(item){
  const x=item?.cross_source;
  if(!x||typeof x!=='object'||Array.isArray(x)||typeof x.plan_allowed!=='boolean'||!Number.isFinite(Date.parse(x.verified_at)))return null;
  const repo=typeof x.repo_url==='string'&&/^https:\/\/github\.com\/[a-z0-9-]{1,39}\/[a-z0-9._-]{1,100}$/.test(x.repo_url)?x.repo_url:'';
  const name=repo.split('/').at(-1);
  if(!repo||['.','..'].includes(name)||name.endsWith('.git')||typeof x.commit_url!=='string'||!x.commit_url.startsWith(repo+'/commit/')||!/[a-f0-9]{40}$/.test(x.commit_url)||x.commit_url.length!==repo.length+8+40)return null;
  if(!Array.isArray(x.videos)||!x.videos.length||x.videos.length>100)return null;
  const videos=x.videos.map(v=>v&&typeof v.url==='string'&&/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/.test(v.url)&&typeof v.digest==='string'&&/^[a-f0-9]{64}$/.test(v.digest)?v.url:'');
  if(videos.some(v=>!v)||new Set(videos).size!==videos.length)return null;
  if(item.source==='GitHub'){
    if(typeof item.url!=='string'||item.url.toLowerCase()!==repo||typeof item.commit_url!=='string'||item.commit_url.toLowerCase()!==x.commit_url)return null;
  }else if(item.source==='YouTube'){
    if(videos.length!==1||videos[0]!==item.url||item.report_digest&&item.report_digest!==x.videos[0].digest)return null;
  }else return null;
  return {repo,commit:x.commit_url,videos,verified_at:x.verified_at,plan_allowed:x.plan_allowed};
}

export function researchRecommendation(value){
  const labels={eligible:'추천 대상',topic:'뮤트 주제',source:'뮤트 출처',age:'기간 범위 밖',hold:'보류',skipped:'건너뜀',inactive:'이전 후보',lab:'기존 실험 기록'};
  if(!value||!Object.hasOwn(labels,value.status)||!Number.isInteger(value.priority_count)||value.priority_count<0||value.priority_count>20)return null;
  return {status:value.status,label:labels[value.status],priority_count:value.priority_count};
}

// Optional saved daily briefing from the private PC desk feed. This is not a live claim or a phone action.
export function researchBriefing(value) {
  if(!value||value.v!==1||typeof value.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.day)||
      !Number.isFinite(Date.parse(value.created_at))||typeof value.limited!=='boolean')return null;
  const text=(v,n=300)=>typeof v==='string'?v.slice(0,n):'';
  const texts=v=>Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,8).map(x=>text(x,160)):[];
  const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
  const sources=(Array.isArray(value.sources)?value.sources:[]).filter(x=>x&&['github','youtube','inbox'].includes(x.source))
    .slice(0,3).map(s=>({source:s.source,name:{github:'GitHub',youtube:'YouTube',inbox:'실험 후보함'}[s.source],label:text(s.label,80),
      fresh:s.fresh===true,last_success:Number.isFinite(Date.parse(s.last_success))?s.last_success:null}));
  const max=Number.isInteger(value.max_daily)&&value.max_daily>=1&&value.max_daily<=15?value.max_daily:5;
  const items=researchRows(value).slice(0,max).map(c=>({
    source:c.source,title:text(c.title,140),summary:text(c.summary),url:researchURL(c.url),readme_url:researchURL(c.readme_url),
    commit_url:researchURL(c.commit_url),evidence_level:text(c.evidence_level,100),change_label:text(c.change_label,40),
    evidence:texts(c.evidence),why:texts(c.why),hypothesis:text(c.hypothesis),environment:text(c.environment),
    validation:text(c.validation),effort:text(c.effort),unknowns:texts(c.unknowns),cross_source:crossSourceView(c),recommendation:researchRecommendation(c.recommendation)
  }));
  return {day:value.day,zone:text(value.zone,80),created_at:value.created_at,limited:value.limited,
    read_at:Number.isFinite(Date.parse(value.read_at))?value.read_at:null,
    total:count(value.total),deferred:count(value.deferred),counts:{initial:count(value.counts?.initial),new:count(value.counts?.new),changed:count(value.counts?.changed)},sources,items};
}

// Optional private experimental outcomes. Job completion and test evidence are kept distinct.
export function researchOutcomes(value){
  const text=(v,n=180)=>typeof v==='string'?v.slice(0,n):'';
  const stamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?v:null;
  const allowed=['queued','running','cancelling','done','failed','cancelled'];
  return (Array.isArray(value)?value:[]).filter(x=>x&&['GitHub','YouTube'].includes(x.source)&&allowed.includes(x.state)&&researchURL(x.url)&&typeof x.title==='string')
    .slice(0,12).map(r=>({
      source:r.source,title:text(r.title,140),url:researchURL(r.url),phase_label:text(r.phase_label,15),state:r.state,
      state_label:text(r.state_label,30),test_label:text(r.test_label,60),test_evidence:text(r.test_evidence,60),
      ...(typeof r.reason==='string'&&r.reason?{reason:text(r.reason,160)}:{}),criterion_status:text(r.criterion_status,100),created:stamp(r.created),finished:stamp(r.finished),
      pr:typeof r.pr==='string'&&/^https:\/\/github\.com\/[a-zA-Z0-9-]+\/[a-zA-Z0-9._-]+\/pull\/[1-9][0-9]*$/.test(r.pr)?r.pr:''
    }));
}

// Optional private Drive backup summary; no credential, folder ID, file body or live Drive access.
export function researchDriveBackup(value){
  if(!value||typeof value.enabled!=='boolean'||typeof value.configured!=='boolean'||!value.counts)return null;
  const counts={};
  for(const key of ['verified','pending','uploading','retry']){
    const n=value.counts[key];if(!Number.isSafeInteger(n)||n<0)return null;counts[key]=n;
  }
  const legacy=Number.isSafeInteger(value.legacy_count)&&value.legacy_count>=0?value.legacy_count:null;
  return {enabled:value.enabled,configured:value.configured,counts,legacy_count:legacy,
    last_verified:typeof value.last_verified==='string'&&Number.isFinite(Date.parse(value.last_verified))?value.last_verified:null,
    error_label:typeof value.error_label==='string'?value.error_label.slice(0,150):''};
}

// ---- the lab: does it run by itself, what is running, what came out. Every word here rests on a record from the PC. ----
const HOUR = 36e5, KST = 9 * HOUR;
const time = v => typeof v === 'string' ? Date.parse(v) : NaN;
const count = v => Number.isSafeInteger(v) && v >= 0 ? v : null;
export const jobKind = job => {
  if (['done', 'failed', 'cancelled', 'queued', 'running', 'cancelling'].includes(job?.state)) return job.state === 'cancelling' ? 'running' : job.state;
  return { 완료: 'done', 중단: 'failed', '서버 재시작으로 중단': 'failed', 취소됨: 'cancelled', 대기: 'queued' }[job?.status] || (job?.status ? 'running' : 'unknown');
};
// Requests that stopped one after another, newest first. One failure is an accident; two in a row is worth a word.
export function stuck(state) {
  const jobs = (state?.jobs || []).filter(j => j), ended = jobs.filter(j => ['done', 'failed'].includes(jobKind(j)));
  if (jobs.some(j => jobKind(j) === 'running')) return null;
  const good = ended.findIndex(j => jobKind(j) === 'done'), n = good < 0 ? ended.length : good;
  return n > 1 ? { n, why: typeof ended[0].reason === 'string' ? ended[0].reason.slice(0, 160) : '' } : null;
}

const NEEDS = {
  programs: ['ChatGPT와 Claude 실행 프로그램', 'PC에 두 프로그램이 모두 설치되어 있어야 해요.'],
  models: ['ChatGPT와 Claude 로그인', 'PC에서 두 계정 모두 로그인하고 남은 한도가 확인되어야 분석이 시작돼요.'],
  git: ['Git', '실험 저장소를 읽고 쓰는 프로그램이에요. PC에서 찾지 못했어요.'],
  github: ['실험 저장소 접속 키', '결과를 GitHub 초안 PR로 올리려면 필요해요.'],
  sandbox: ['안전한 시험 공간', 'AI가 만든 코드를 내 파일과 떼어 놓고 돌리는 곳이에요. 윈도우에는 아직 없어서 시험 단계를 건너뛰어요.'],
};
export function labRecord(value) {
  if (value?.v !== 1 || typeof value.auto?.on !== 'boolean') return null;
  const stamp = v => Number.isFinite(time(v)) ? v : null;
  return {
    auto: { on: value.auto.on, min: count(value.auto.min_score) || 0 },
    needs: (Array.isArray(value.needs) ? value.needs : []).filter(k => Object.hasOwn(NEEDS, k)).map(k => ({ key: k, title: NEEDS[k][0], text: NEEDS[k][1] })),
    collect: (Array.isArray(value.collect) ? value.collect : []).filter(c => c && ['youtube', 'github'].includes(c.id)).slice(0, 2)
      .map(c => ({ name: c.id === 'youtube' ? 'YouTube' : 'GitHub', ok: c.ok === true, paused: c.paused === true, last: stamp(c.last), next: c.paused ? null : stamp(c.next) })),
  };
}
// A PC with an older NEO sends no lab record; its morning briefing still says when each source was read.
function collected(state) {
  const list = state?.home?.daily_briefing?.research?.sources;
  return (Array.isArray(list) ? list : []).filter(s => ['youtube', 'github'].includes(s?.source))
    .map(s => ({ name: s.source === 'youtube' ? 'YouTube' : 'GitHub', ok: s.fresh === true, paused: false, last: Number.isFinite(time(s.last_attempt)) ? s.last_attempt : null, next: Number.isFinite(time(s.retry_at)) ? s.retry_at : null }));
}
export function outcomeLine(r) {
  const plan = r.phase_label === '계획', why = r.reason ? ' ' + r.reason : '';
  if (r.state === 'queued') return { tone: 'wait', word: '차례 대기', text: plan ? '시험 계획을 세울 차례를 기다려요.' : '실험을 시작할 차례를 기다려요.' };
  if (r.state === 'running' || r.state === 'cancelling') return { tone: 'live', word: '진행 중', text: plan ? '무엇을 어떻게 시험할지 계획을 세우고 있어요.' : '실험을 만들고 확인하는 중이에요.' };
  if (r.state === 'cancelled') return { tone: 'skip', word: '취소', text: '끝나기 전에 취소했어요.' };
  if (r.state === 'failed') return { tone: 'fail', word: '중단', text: (plan ? '시험 계획을 세우다가 멈췄어요.' : '실험을 만들다가 멈췄어요.') + why };
  if (plan) return { tone: 'wait', word: '계획 완료', text: '시험 계획이 나왔어요. PC에서 승인하면 실험을 시작해요.' };
  if (r.test_label.startsWith('테스트 통과')) return { tone: 'pass', word: '통과', text: '만든 코드가 자기 시험을 통과했어요.' };
  if (r.test_label.startsWith('테스트 실패')) return { tone: 'fail', word: '실패', text: '만든 코드가 시험을 통과하지 못했어요.' };
  if (r.test_label.startsWith('테스트 실행 안 함')) return { tone: 'skip', word: '시험 안 함', text: '코드는 만들었지만 시험은 돌리지 못했어요.' };
  return { tone: 'skip', word: '확인 필요', text: '끝났지만 시험 기록을 확인하지 못했어요.' };
}
export function labView(desk, state, now = Date.now()) {
  const on = pcStatus(state, now).on, lab = labRecord(desk?.lab), kpi = desk?.radar?.kpi || {};
  const all = researchOutcomes(desk?.research?.outcomes), going = all.filter(r => ['queued', 'running', 'cancelling'].includes(r.state));
  const past = all.filter(r => !going.includes(r)).sort((a, b) => (b.finished || b.created || '').localeCompare(a.finished || a.created || ''));
  const running = going.filter(r => r.state !== 'queued').length, waiting = going.length - running, needs = lab?.needs || [];
  const real = past.filter(r => r.phase_label !== '계획' && r.state === 'done'), passed = real.filter(r => outcomeLine(r).tone === 'pass').length;
  const collect = lab ? lab.collect : collected(state), found = count(kpi.found), read = (state?.jobs || []).filter(j => String(j?.task).startsWith(RADAR_TAG)).map(jobKind), made = Math.max(count(kpi.experiments) || 0, all.filter(r => r.phase_label !== '계획').length);
  const cannot = needs.some(n => n.key !== 'sandbox'), noModel = needs.some(n => ['programs', 'models'].includes(n.key));    // reading a video needs no repository key
  const reading = on && read.includes('running'), analysed = Math.max(count(kpi.analysed) || 0, read.filter(k => k === 'done').length) || count(kpi.analysed);
  let title, sub, short;
  if (!on) [title, sub, short] = pcStatus(state, now).lost ? ['PC와 소식이 끊겨 실험실도 멈춰 있어요', 'PC가 켜져 있다면 네오를 다시 열어 주세요. 아래는 마지막 기록이에요.', 'PC 소식을 기다리는 중']
    : ['PC가 꺼져 있어 실험실도 쉬고 있어요', '아래는 PC가 켜져 있을 때의 마지막 기록이에요.', 'PC가 꺼져 쉬는 중'];
  else if (running) [title, sub, short] = [`지금 ${running}개를 돌리고 있어요`, waiting ? `${waiting}개는 차례를 기다려요.` : '끝나면 아래에 결과가 나타나요.', '지금 돌리는 중'];
  else if (waiting) [title, sub, short] = [`${waiting}개가 차례를 기다려요`, '앞의 업무가 끝나면 시작해요.', '차례를 기다리는 중'];
  else if (lab?.auto.on) [title, sub, short] = cannot ? ['자동 실험을 켰지만 아직 시작하지 못해요', '아래에 남은 것을 채우면 저절로 시작해요.', '켜졌지만 준비가 더 필요해요'] : ['자동 실험이 켜져 있어요', `관련도 ${lab.auto.min}점 이상인 영상 제안은 승인 없이 시작해요.`, '자동 실험 켜짐'];
  else if (lab) [title, sub, short] = ['자동 실험은 꺼져 있어요', '후보는 자동으로 모아요. 실험은 PC에서 승인해야 시작해요.', '자동 실험 꺼짐'];
  else [title, sub, short] = [real.length ? '지금 도는 실험은 없어요' : '아직 끝까지 돌린 실험이 없어요', '후보 모으기만 자동으로 되고 있어요.', real.length ? '도는 실험 없음' : '끝난 실험 없음'];
  const fresh = on && collect.some(c => c.last && now - time(c.last) < 26 * HOUR && !c.paused);
  const line = [
    { label: '모으기', n: found, state: fresh ? 'on' : 'off', note: fresh ? '자동' : on ? '멈춤' : '쉬는 중' },
    { label: '분석', n: analysed, state: reading ? 'live' : analysed ? 'on' : found && (noModel || !lab) ? 'stop' : 'off', note: reading ? '하는 중' : analysed ? '자동' : noModel ? '준비 필요' : '아직 없음' },
    { label: '실험', n: made, state: running ? 'live' : made ? 'on' : 'off', note: running ? '도는 중' : lab ? lab.auto.on ? '자동' : '승인하면' : made ? '' : '아직 없음' },
    { label: '통과', n: passed, state: passed ? 'on' : 'off', note: real.length ? `${real.length}개 중` : '아직 없음' },
  ];
  const next = !on ? 'PC가 돌아오면 알 수 있어요' : running || waiting ? '지금 차례대로 하고 있어요' : !lab ? '정해진 실험이 없어요' : !lab.auto.on ? '예정 없음. PC에서 후보를 승인하면 시작해요' : cannot ? '준비가 끝나면 시작해요' : '기준을 넘는 제안이 나오면 바로 시작해요';
  return { on, known: Boolean(lab), auto: lab ? lab.auto.on : null, title, sub, short, line, going, past, last: past[0] || null, next, needs, collect, tone: !on ? 'off' : running ? 'live' : lab?.auto.on && !cannot ? 'on' : 'idle' };
}

// Reports on finished experiments. Only a known result, a known basis and https links get through.
export const REPORT_WORDS = { pass: '시험 통과', fail: '시험 실패', skip: '시험 못 함', merged: '병합한 실험', unknown: '기록 부족', conflict: '기록 불일치' };
const REPORT_BASIS = { 확인: '시험을 실제로 돌린 기록', 기록: '내가 병합한 실험 문서' };
export function labReports(desk) {
  const text = (v, n = 320) => typeof v === 'string' ? v.slice(0, n) : '', list = v => Array.isArray(v) ? v : [], lines = v => list(v).map(t => text(t)).filter(Boolean).slice(0, 8);
  const link = v => { try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''; } catch { return ''; } };
  return list(desk?.lab?.reports).filter(r => r && /^[\w.-]{1,100}$/.test(r.id) && Object.hasOwn(REPORT_WORDS, r.result) && text(r.title)).slice(0, 12).map(r => ({
    id: r.id, title: text(r.title, 140), result: r.result, day: /^\d{4}-\d\d-\d\d$/.test(r.day) ? r.day : '', verdict: ['채택', '보류', '폐기'].includes(r.verdict) ? r.verdict : '',
    conclusion: text(r.conclusion), about: text(r.about), question: text(r.question), apply: text(r.apply), guess: text(r.guess), why_not: text(r.why_not), learned: r.learned === true,
    measures: list(r.measures).filter(m => Array.isArray(m) && text(m[0]) && text(m[1])).slice(0, 8).map(m => [text(m[0], 60), text(m[1], 80)]),
    facts: list(r.facts).filter(f => Array.isArray(f) && Object.hasOwn(REPORT_BASIS, f[0]) && text(f[1])).slice(0, 8).map(f => ({ text: text(f[1]), basis: REPORT_BASIS[f[0]] })),
    told: lines(r.told), limits: lines(r.limits), url: link(r.url), pr: link(r.pr) }));
}

// ---- 유튜브 and GitHub: what was analysed, what waits, why it waits, and the words of a request for one of them ----
const RADAR_TAG = '[AI 기술 레이더]';                                        // radar.py: a finished job with this first line is listed as an analysis
const VIDEO_URL = /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/, REPO_NAME = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;
const flat = (v, n) => [...String(v || '').replace(/\s+/g, ' ').trim()].slice(0, n).join('');       // whole characters: half an emoji would spoil the file
const videoHead = v => `${RADAR_TAG} ${flat(v.channel, 40) || 'YouTube'} 새 영상 분석: ${flat(v.title, 40)}`;
export function videoTask(v) {
  if (!VIDEO_URL.test(v?.url || '') || !flat(v.title, 120)) return '';
  return `${videoHead(v)}
영상: ${flat(v.title, 120)}
링크: ${v.url}

이 영상이 다루는 AI 기술을 분석하고, 데이터 엔지니어 취업 준비와 내 프로젝트에 시험해 볼 가치가 있는지 판단해 주세요. 영상을 직접 보거나 자막을 읽지 못했다면 첫 줄에 '자막 없이 분석함'이라고 적고, 공식 문서와 출처를 웹에서 확인해 주세요.
아래 제목을 그대로 써서 답해 주세요.
## 한 줄 요약
## 핵심 기술
3개 이내, 각 2~3문장.
## 관련도 점수
"관련도 점수: N/5" 한 줄과 이유.
## 주의점`;
}
export const repoTask = name => REPO_NAME.test(name || '') ? `GitHub 저장소 https://github.com/${name} 를 분석해 주세요.
무엇을 하는 저장소인지, 최근 별이 늘어난 이유, 데이터 분석 취업 준비에 쓸 수 있는 점을 출처와 함께 알려 주세요.` : '';
const WAITS = { queued: '분석 차례를 기다려요.', running: '지금 분석하고 있어요.' };
function askedJob(state, starts) {                                          // the newest request for the same thing; a stopped one can be asked again
  const job = (state?.jobs || []).find(j => typeof j?.task === 'string' && starts(j.task)), kind = job && jobKind(job);
  return kind === 'done' && job.detail ? { id: job.id, done: true, text: '' } : WAITS[kind] ? { id: job.id, done: false, text: WAITS[kind] } : null;
}
export const repoJob = (state, name) => askedJob(state, t => t.startsWith(`GitHub 저장소 https://github.com/${name} `));
export function watchView(desk, state, now = Date.now()) {
  const radar = desk?.radar || {}, all = (Array.isArray(radar.items) ? radar.items : []).map((x, n) => ({ ...x, n }));
  const read = new Set(all.filter(x => !x.fresh && x.url).map(x => x.url));
  const items = all.filter(x => !x.fresh || !read.has(x.url)).map(x => {    // a video analysed on request is still on the PC's waiting list
    const job = x.fresh ? askedJob(state, t => t === videoHead(x)) : null;
    return job?.done ? { ...x, fresh: false, job: job.id } : job ? { ...x, asked: job.text } : x;
  });
  const found = count(radar.kpi?.found) || 0, done = Math.max(count(radar.kpi?.analysed) || 0, items.filter(x => !x.fresh).length);
  const pc = pcStatus(state, now), needs = labRecord(desk?.lab)?.needs.map(n => n.key), busy = (state?.jobs || []).filter(j => String(j?.task).startsWith(RADAR_TAG) && jobKind(j) === 'running').length;
  const repos = Array.isArray(desk?.github?.today) ? desk.github.today.length : 0;
  const title = busy ? '지금 영상을 분석하고 있어요' : done ? `영상 ${number(done)}개를 분석했어요` : found ? '아직 분석한 영상이 없어요' : '아직 찾은 영상이 없어요';
  const why = !pc.on ? 'PC의 네오가 다시 연결되면 이어서 해요.' : busy ? '끝나면 여기에 나타나요.'
    : needs?.includes('programs') ? 'PC의 네오가 ChatGPT와 Claude 실행 프로그램을 찾지 못해 자동 분석이 멈춰 있어요.'
    : needs?.includes('models') ? 'PC의 네오가 ChatGPT와 Claude의 로그인이나 남은 한도를 확인하지 못해 자동 분석이 기다리고 있어요.'
    : done ? '' : found ? 'PC의 네오가 자동 분석을 아직 시작하지 못했어요.' : '';
  const text = [found && `채널 ${number(radar.kpi?.channels)}개에서 새 영상 ${number(found)}개를 찾았어요.`, why, found && pc.on && !busy && '보고 싶은 영상은 아래에서 바로 맡길 수 있어요.'].filter(Boolean).join(' ');
  const short = [found ? done ? `영상 ${number(done)}개 분석함` : `새 영상 ${number(found)}개` : '', repos && `저장소 ${repos}개`].filter(Boolean).join(', ') || '아직 모은 것이 없어요';
  return { items, found, done, title, text, short };
}
// What the PC read in a repository's README. The PC writes "… 확인 전" for a part it found nothing on; those stay out.
export function docFacts(a) {
  if (!a || !['documented', 'limited'].includes(a.status)) return '';
  return [...new Set([a.purpose, ...(Array.isArray(a.features) ? a.features : []), ...(Array.isArray(a.usage) ? a.usage : [])])]
    .filter(t => typeof t === 'string' && t && !/확인 전$/.test(t)).slice(0, 6).map(t => t.slice(0, 200)).join(', ');
}

// ---- the day on NEO's dial: midnight at the top, one turn is 24 hours, Korea time ----
export function dayMarks(state, desk, now = Date.now()) {
  const local = new Date(now + KST), today = local.toISOString().slice(0, 10), part = ms => ((ms + KST) % DAY) / DAY, same = ms => new Date(ms + KST).toISOString().slice(0, 10) === today;
  const marks = [], lab = labRecord(desk?.lab);
  let jobs = 0;
  for (const j of state?.jobs || []) {
    const at = Date.parse(String(j.created || '').replace(' ', 'T') + 'Z');
    if (Number.isFinite(at) && same(at)) { jobs++; marks.push({ at: part(at), kind: jobKind(j) }); }
  }
  for (const e of state?.home?.events || []) if (e.day === today && /^\d\d:\d\d/.test(e.time || '')) marks.push({ at: (+e.time.slice(0, 2) * 60 + +e.time.slice(3, 5)) / 1440, kind: 'event' });
  const next = (lab?.collect || []).map(c => time(c.next)).filter(t => t > now).sort((a, b) => a - b);
  if (!pcStatus(state, now).on) next.length = 0;                            // a PC that is off collects nothing
  for (const t of next) if (same(t)) marks.push({ at: part(t), kind: 'collect' });
  const pc = state?.pc, off = pc && !pcStatus(state, now).on && Number.isFinite(time(pc.seen)) ? `${when(pc.seen)}부터 ${pc.on ? '소식이 없어요' : '꺼져 있어요'}` : '';
  const words = off || [jobs ? `오늘 맡긴 일 ${jobs}건` : '', next.length && same(next[0]) ? `다음 자동 수집 ${clockText(next[0])}` : ''].filter(Boolean).join(', ');
  return { now: part(now), marks, words };
}
export const clockText = ms => korean(new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: 'numeric', minute: '2-digit' }).format(new Date(ms)));

// Deadlines and events in one list, the nearest first.
export function comingDays(home) {
  const today = home?.today || '';
  return [...(home?.upcoming || []).map(a => ({ day: a.due, title: `${a.name} ${a.role || ''}`.trim(), text: [a.stage, a.time && a.time + '까지'].filter(Boolean).join(', '), due: true })),
    ...(home?.events || []).map(e => ({ day: e.day, title: e.title, text: e.time || '', due: false }))]
    .filter(x => /^\d{4}-\d\d-\d\d/.test(x.day || '')).sort((a, b) => a.day.localeCompare(b.day)).map(x => ({ ...x, left: dday(x.day, today) }));
}

// ---- 마감 알림 (alerts.js draws it, due_alerts.py on the PC sends them) ----
// Where this phone stands: an older PC, a browser without alerts, blocked, off, on its way to the PC, forgotten by it, or on.
export function alertStep(state, own, { can, permission }) {
  const alerts = state?.alerts;
  if (state?.capabilities?.due_alerts !== true || !alerts?.key) return 'old';
  if (!can) return 'none';
  if (permission === 'denied') return 'denied';
  if (!own?.want || permission !== 'granted') return 'off';
  if ((alerts.phones || []).includes(own.device)) return 'on';
  const answer = (state.requests || []).find(r => r.id === own.id);
  if (answer?.error) return 'off';
  return answer || Date.parse(state.pc?.seen) - own.at > 600e3 ? 'lost' : 'going';
}
const WEEK = '일월화수목금토';
export function closing(a) {
  const day = `${dayText(a.due)}(${WEEK[new Date(a.due + 'T00:00:00Z').getUTCDay()]})`;
  return a.time ? `${day} ${a.time}까지` : `${day}, 시각은 공고에 없어요`;
}
// The applications that still have a deadline ahead, nearest first, and the presses of 지원했어요 that the PC has not taken yet.
export function deadlineRows(state, marks, today) {
  const taken = new Set((state?.requests || []).map(r => r.id)), left = {}, list = [];
  for (const a of state?.applications || []) {
    if (!a.id || !/^\d{4}-\d\d-\d\d$/.test(a.due || '') || a.due < today) continue;
    const mark = marks?.[a.id], going = Boolean(mark) && mark.sent !== a.sent && !taken.has(mark.id), days = dday(a.due, today);
    if (going) left[a.id] = mark;
    list.push({ ...a, sent: going ? mark.sent : a.sent, going, left: days, soon: !a.sent && /^D-(day|[0-3])$/.test(days), closes: closing(a) });
  }
  return { list, marks: left };
}
