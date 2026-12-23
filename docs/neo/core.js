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

export function hub(key, fetcher = (...a) => fetch(...a)) {
  async function call(path, { method = 'GET', body, raw = false, none } = {}) {
    let res;
    try {
      res = await fetcher(API + path, {
        method, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { Authorization: 'Bearer ' + key, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    } catch { throw new HubError(0, explain(0)); }
    if (res.status === 404 && none !== undefined) return none;
    if (!res.ok) throw new HubError(res.status, explain(res.status));
    return res.json();
  }
  const isId = id => /^\d{1,15}$/.test(String(id));
  return {
    // The key is kept only when it opens the private repository and may write to it.
    async check() {
      const repo = await call('');
      if (repo.private !== true) throw new HubError(1, 'neo-data 저장소가 공개예요. 비공개로 바꾼 뒤 다시 연결해 주세요.');
      if (!repo.permissions?.push) throw new HubError(1, '이 키로는 요청을 보낼 수 없어요. Contents를 Read and write로 주세요.');
    },
    state: () => call('/contents/state.json?ref=state', { raw: true, none: null }),
    job: id => isId(id) ? call(`/contents/jobs/${id}.json?ref=state`, { raw: true, none: null }) : Promise.resolve(null),
    async waiting() {
      const files = await call('/contents/requests', { none: [] });
      return (Array.isArray(files) ? files : []).filter(f => f.type === 'file' && f.name.endsWith('.json')).map(f => f.name.slice(0, -5));
    },
    // Sending the same request again (a timeout, a double tap) writes the same file name, which GitHub refuses:
    // that answer means it already arrived.
    async send(request) {
      try {
        await call(`/contents/requests/${request.id}.json`, { method: 'PUT', body: { message: '폰 요청', content: base64(JSON.stringify(request)) } });
      } catch (e) { if (e.status !== 422) throw e; }
    },
  };
}

export function base64(text) {
  let out = '';
  for (const byte of new TextEncoder().encode(text)) out += String.fromCharCode(byte);
  return btoa(out);
}

export function newRequest(task, mode, web, id = crypto.randomUUID()) {
  return { v: 1, id, task: task.trim().slice(0, MAX_TASK), mode, web: Boolean(web) };
}

const clock = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const when = value => { const d = new Date(value); return Number.isNaN(d.getTime()) ? '' : clock.format(d); };
// The PC's database keeps UTC without saying so: "2026-12-24 01:02:03".
export const dbTime = value => when(String(value || '').replace(' ', 'T') + 'Z');

export function pcStatus(state, now = Date.now()) {
  if (!state?.pc) return { on: false, text: 'PC와 아직 연결되지 않았어요' };
  const seen = Date.parse(state.pc.seen), age = (now - seen) / 1000;
  if (state.pc.on && age < QUIET) return { on: true, text: 'PC 켜짐' };
  return { on: false, text: `PC 꺼짐 · ${when(seen)}부터` };
}

// What NEO is doing, for its look and the line under it. A record that the PC left behind when it went off is not "working".
const ENDED = ['완료', '중단', '서버 재시작으로 중단', '취소됨'];
export const MODELS = ['ChatGPT', 'Claude', 'Gemini'];
export function doing(state, waiting = [], now = Date.now()) {
  const taken = new Set((state?.requests || []).map(r => r.id)), left = waiting.filter(id => !taken.has(id)).length;
  if (!pcStatus(state, now).on) return { phase: 'offline', lit: [], line: left ? `요청 ${left}개가 PC를 기다려요` : state ? '요청을 남기면 PC를 켤 때 시작해요' : 'PC의 네오를 켜면 시작돼요' };
  const run = (state.jobs || []).filter(j => j.status && j.status !== '대기' && !ENDED.includes(j.status));
  if (run.length) return { phase: 'working', lit: MODELS.map((_, i) => i).filter(i => run.some(j => j.status.includes(MODELS[i]))), line: `${run[0].status}${run.length > 1 ? ` 외 ${run.length - 1}건` : ''}` };
  if (left || (state.jobs || []).some(j => j.status === '대기')) return { phase: 'thinking', lit: [], line: '요청을 받는 중이에요' };
  return { phase: 'idle', lit: [], line: '새 요청을 기다리고 있어요' };
}

// What became of each request: still waiting for the PC, taken (with its job), or refused with a reason.
export function requestList(state, waiting, sent) {
  const known = new Map((state?.requests || []).map(r => [r.id, r]));
  const jobs = new Map((state?.jobs || []).map(j => [j.id, j]));
  const ids = [...new Set([...sent.map(s => s.id), ...waiting, ...known.keys()])];
  const titles = new Map(sent.map(s => [s.id, s.title]));
  return ids.map(id => {
    const r = known.get(id), job = r && jobs.get(r.job);
    if (r?.error) return { id, title: titles.get(id) || '요청', text: r.error };
    if (r) return { id, title: job?.task || titles.get(id) || '요청', text: job ? job.status : '접수됨', job: job?.detail ? job.id : null };
    return { id, title: titles.get(id) || '요청', text: 'PC가 켜져 있으면 곧, 꺼져 있으면 켤 때 시작해요' };
  });
}

export function dday(due, today) {
  const days = Math.round((Date.parse(due) - Date.parse(today)) / 864e5);
  return Number.isNaN(days) ? '' : days === 0 ? 'D-day' : days > 0 ? 'D-' + days : '지남';
}

// Results are model text. They become plain blocks; the page builds elements from them and never inserts HTML.
export function blocks(text) {
  const out = [], lines = String(text || '').replace(/\r/g, '').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      const code = [];
      while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]);
      out.push({ kind: 'pre', text: code.join('\n') });
    } else if (/^\s*\|.*\|\s*$/.test(line)) {
      const table = [line];
      while (i + 1 < lines.length && /^\s*\|.*\|\s*$/.test(lines[i + 1])) table.push(lines[++i]);
      out.push({ kind: 'pre', text: table.filter(r => !/^[\s|:-]+$/.test(r)).join('\n') });
    } else if (/^#{1,6}\s/.test(line)) out.push({ kind: 'h', text: line.replace(/^#+\s*/, '') });
    else if (/^\s*([-*•]|\d+[.)])\s/.test(line)) {
      const last = out.at(-1), item = line.trim().replace(/^[-*•]\s+/, '');
      if (last?.kind === 'ul') last.items.push(item); else out.push({ kind: 'ul', items: [item] });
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
    if (m[1]) out.push({ tag: 'strong', text: m[1] });
    else if (m[2]) out.push({ tag: 'code', text: m[2] });
    else out.push({ tag: 'a', text: m[3] || m[5], href: m[4] || m[5] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}
