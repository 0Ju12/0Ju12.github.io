// 되묻기: the one question NEO asks before it starts a job, with answers to press. ask_first.py on the PC decides when to ask.
// The same file serves the phone page (docs/neo/ask.js) and the PC app (neo_ask.js); change both.

const node = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== '')); return e; };
const press = (label, run, attrs = {}) => { const b = node('button', { type: 'button', ...attrs }, label); b.onclick = run; return b; };
const day = at => new Date(at + 9 * 36e5).toISOString().slice(0, 10);

export function untilWords(until, now = Date.now()) {
  const at = Date.parse(until), t = new Date(at + 9 * 36e5), h = t.getUTCHours(), m = t.getUTCMinutes();
  if (!Number.isFinite(at)) return '';
  const date = day(at) === day(now) ? '' : `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일 `;
  return `${date}${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${m ? ` ${m}분` : ''}`;
}
// What happens when nobody answers, in words.
export function silence(ask, now = Date.now()) {
  if (!ask.until) return '답을 주실 때까지 이 일은 시작하지 않아요. 다른 일은 그대로 해요.';
  return Date.parse(ask.until) > now ? `답이 없으면 ${untilWords(ask.until, now)}에 이렇게 생각하고 시작해요: ${ask.assume}` : `답이 없어 곧 이렇게 생각하고 시작해요: ${ask.assume}`;
}
export const usedWords = used => !used?.asked ? '' : `최근 30일에 ${used.asked}번 여쭸고, 그 때문에 AI를 ${used.calls ? `${used.calls}번 더 썼어요.` : '더 쓰지는 않았어요.'}`;
// The number begins with the time, so that the PC takes what this device sent once and in order.
export const askRequest = (act, job, more = {}, now = Date.now(), random = crypto.randomUUID().slice(0, 8)) => ({ v: 1, id: `ask-${String(now).padStart(13, '0')}-${random}`, act, job, ...more });

// view: ask_first.py's view(). act(request) -> Promise. only: one job's question, on that job's own page.
// going: {job: true} while an answer is on its way. errors: {job: words} from a refused answer.
export function drawAsks(host, view, { act, open, only = null, going = {}, errors = {} }) {
  const all = Array.isArray(view?.open) ? view.open : [], asks = only === null ? all : all.filter(a => a.job === only), now = Date.now();
  const key = JSON.stringify([asks.map(a => [a, silence(a, now)]), going, errors, usedWords(view?.used)]);
  host.classList.add('asks'); host.hidden = !asks.length;
  if (host.dataset.drawn === key) return;
  host.dataset.drawn = key;
  // What the person is writing outlives a redraw, the cursor too.
  const kept = new Map([...host.querySelectorAll('textarea')].map(t => [t.dataset.job, t.value])), focus = host.contains(document.activeElement) ? document.activeElement : null;
  const held = focus && [focus.dataset.job, focus.dataset.k, focus.selectionStart];
  host.replaceChildren(...asks.map(a => card(a)));
  if (asks.length && usedWords(view.used)) host.append(node('p', { class: 'ask-used' }, usedWords(view.used)));
  if (held) { const f = host.querySelector(`[data-job="${held[0]}"][data-k="${held[1]}"]:not(:disabled)`); f?.focus({ preventScroll: true }); if (f?.tagName === 'TEXTAREA') f.setSelectionRange(held[2], held[2]); }

  function card(a) {
    const box = node('article', { class: 'ask' }), note = node('p', { class: 'ask-note', role: 'status' }, errors[a.job] || ''), on = going[a.job];
    note.dataset.bad = errors[a.job] ? '1' : '';
    const send = async (kind, more) => {
      for (const b of box.querySelectorAll('button,textarea')) b.disabled = true;
      note.textContent = ''; note.dataset.bad = '';
      try { await act(askRequest(kind, a.job, more)); }
      catch (e) { note.textContent = e.message || '보내지 못했어요. 다시 눌러 주세요.'; note.dataset.bad = '1'; for (const b of box.querySelectorAll('button,textarea')) b.disabled = false; ready(); }
    };
    const title = only === null && open ? press(a.task, () => open(a.job), { class: 'ask-task' }) : node('small', {}, a.task);
    box.append(node('small', { class: 'ask-lead' }, '시작하기 전에 하나만 여쭤볼게요'), node('h3', {}, a.question), title);
    if (on) { box.append(node('p', { class: 'ask-note', role: 'status' }, on === true ? 'PC에 전하는 중이에요.' : on)); return box; }
    if (a.options.length) box.append(node('div', { class: 'ask-options', role: 'group', 'aria-label': '고를 답' }, a.options.map((o, i) => press(o, () => send('answer', { pick: i }), { 'data-job': a.job, 'data-k': 'o' + i }))));
    const text = node('textarea', { rows: a.options.length ? 1 : 3, maxlength: 4000, placeholder: a.options.length ? '다른 답이면 여기에 적어 주세요' : '여기에 적거나 글을 붙여 넣어 주세요', 'aria-label': '답 적기', 'data-job': a.job, 'data-k': 'text' });
    const go = press('답하기', () => send('answer', { text: text.value }), { class: 'btn', 'data-job': a.job, 'data-k': 'go' }), ready = () => { go.disabled = !text.value.trim(); };
    text.value = kept.get(String(a.job)) || ''; text.oninput = ready; ready();
    box.append(node('div', { class: 'ask-write' }, text, go), node('p', { class: 'ask-silence' }, silence(a, now)));
    const small = (label, kind) => press(label, () => send(kind), { class: 'quiet btn-line', 'data-job': a.job, 'data-k': kind });
    box.append(node('p', { class: 'buttons' }, a.guess ? small('알아서 해 주세요', 'go') : '', a.until ? small('답할 때까지 기다리기', 'wait') : '', small('이 일 그만두기', 'stop')), note);
    return box;
  }
}
