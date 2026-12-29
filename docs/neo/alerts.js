// 마감 알림: this phone's browser gives the PC an address, and the PC (due_alerts.py) sends one short encrypted message
// before an application closes. Here: turning it on and off, trying it, and the list of deadlines above it.
import { pcStatus, when, alertStep, deadlineRows } from './core.js';
import { $, node } from './dom.js';

const KEY = 'neo.phone.alerts', out = { target: '_blank', rel: 'noopener noreferrer' };
const mine = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const keep = change => localStorage.setItem(KEY, JSON.stringify({ ...mine(), ...change }));
const newId = kind => kind + '-' + crypto.randomUUID();
const can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const bytes = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const text = buffer => btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const seen = { state: null, send: null }, me = { busy: '', error: '', drawn: '' };

async function worker() {
  const reg = await navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' });
  if (!reg.active) await new Promise(done => { const w = reg.installing || reg.waiting; w.addEventListener('statechange', () => { if (w.state === 'activated') done(); }); if (w.state === 'activated') done(); });
  return reg;
}
// An address made for another key of the PC is of no use: the PC could not write to it.
async function address(key) {
  const reg = await worker();
  let sub = await reg.pushManager.getSubscription();
  if (sub && text(sub.options.applicationServerKey || new ArrayBuffer(0)) !== key) { await sub.unsubscribe(); sub = null; }
  return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
}
async function tellPC(act, more = {}) {
  const device = mine().device || crypto.randomUUID().replaceAll('-', ''), id = newId('push');
  await seen.send({ v: 1, id, act, device, ...more });
  return { device, id, at: Date.now() };
}
async function connect(key) {
  const sub = await address(key), { endpoint, keys } = sub.toJSON();
  const sent = await tellPC('on', { endpoint, p256dh: keys.p256dh, auth: keys.auth, for: key });
  keep({ ...sent, want: true, endpoint, tried: '' });
}
const words = e => e?.name === 'NotAllowedError' ? '알림이 허용되지 않았어요.' : e?.status !== undefined ? e.message : '이 브라우저에서 알림을 켜지 못했어요. 크롬에서 네오를 열고 다시 눌러 주세요.';
async function run(name, work) {
  if (me.busy) return;
  me.busy = name; me.error = ''; draw();
  try { await work(); } catch (e) { me.error = words(e); }
  me.busy = ''; draw();
}
const turnOn = () => {
  const asked = Notification.requestPermission();                             // first of all: the browser wants it inside the press
  return run('on', async () => { if (await asked === 'granted') await connect(seen.state.alerts.key); });
};
const turnOff = () => run('off', async () => {
  const reg = await navigator.serviceWorker.getRegistration('./');
  await (await reg?.pushManager.getSubscription())?.unsubscribe();            // from here on nothing can arrive, also when the PC is off
  const off = tellPC('off');
  keep({ want: false, device: undefined, tried: '' });                       // turned on again, this is a new phone to the PC
  await off;
});
const tryIt = () => run('test', async () => { const sent = await tellPC('test'); keep({ tried: sent.id, triedAt: sent.at }); });
// The page is being disconnected from NEO: nothing may ring on this phone any more.
export const alertsOn = state => alertStep(state, mine(), { can: can(), permission: can() ? Notification.permission : '' }) === 'on';
export async function forgetAlerts() {
  localStorage.removeItem(KEY); me.drawn = '';
  try { const reg = await navigator.serviceWorker?.getRegistration('./'); await (await reg?.pushManager.getSubscription())?.unsubscribe(); await reg?.unregister(); } catch { /* nothing was on */ }
}
// The browser changed the address, the PC has a new key, or the PC lost this phone: hand the address over again, quietly.
async function mend(step) {
  const own = mine(), key = seen.state?.alerts?.key;
  if (!own.want || !key || me.busy || !can() || Notification.permission !== 'granted' || Date.now() - (own.checked || 0) < 600e3) return;
  keep({ checked: Date.now() });
  try {
    const sub = await address(key);
    if (step === 'lost' || sub.endpoint !== own.endpoint) { await connect(key); draw(); }
  } catch { /* the card says what is missing */ }
}

const HOW = '마감 7일, 3일, 하루 전과 당일 아침 9시에, 그리고 마감 3시간 전에 알려 드려요. PC가 켜져 있을 때 보내요.';
const how = () => seen.state?.capabilities?.later === true ? HOW + ' 예약해 둔 시간과 맡긴 일이 끝났을 때도 폰이 울려요.' : HOW;
function card() {
  const own = mine(), alerts = seen.state?.alerts, pcOn = pcStatus(seen.state).on;
  const step = alertStep(seen.state, own, { can: can(), permission: can() ? Notification.permission : '' });
  const button = (label, press, attrs = {}) => { const b = node('button', me.busy ? '잠시만요…' : label, { type: 'button', ...attrs }); b.disabled = Boolean(me.busy); b.onclick = press; return b; };
  const rows = [node('h3', step === 'on' ? '폰 알림이 켜져 있어요' : step === 'going' ? '폰 알림을 켜는 중이에요' : '폰 알림')], acts = node('p', null, { class: 'buttons' });
  const say = (t, attrs = { class: 'muted' }) => rows.push(node('p', t, attrs));
  if (step === 'old') say('PC의 네오를 새 버전으로 바꾸면 여기서 켤 수 있어요.');
  else if (step === 'none') say('이 브라우저에서는 알림을 받을 수 없어요. 안드로이드 폰의 크롬에서 네오를 열어 주세요.');
  else if (step === 'denied') say('폰에서 네오의 알림이 막혀 있어요. 크롬에서 이 화면을 열고 주소 왼쪽 단추, 권한, 알림을 차례로 눌러 허용해 주세요.');
  else if (step === 'off') { say(how()); acts.append(button('폰 알림 켜기', turnOn, { 'data-k': 'on' })); }
  else if (step === 'going' || step === 'lost') { say(pcOn ? 'PC가 곧 받아요. 1분쯤 걸려요.' : 'PC를 켜면 이어져요.'); acts.append(button('끄기', turnOff, { class: 'quiet', 'data-k': 'off' })); }
  else {
    const next = (seen.state.applications || []).map(a => a.alert).filter(Boolean).sort()[0], tried = own.tried && (seen.state.requests || []).find(r => r.id === own.tried);
    say(next ? `다음 알림은 ${when(next)}이에요.` : '알려 드릴 마감이 아직 없어요.'); say(how());
    if (!pcOn) say('지금은 PC가 꺼져 있어요. PC를 켜야 알림이 와요.', { class: 'note' });
    if (own.tried) say(tried?.error || (tried ? '시험 알림을 보냈어요. 안 보이면 폰 설정에서 크롬의 알림을 확인해 주세요.' : pcOn ? '시험 알림을 부탁했어요. PC가 곧 보내요.' : '시험 알림은 PC를 켜면 와요.'), { class: tried?.error ? 'note' : 'muted', role: 'status' });
    acts.append(button('시험 알림 받기', tryIt, { class: 'quiet', 'data-k': 'test' }), button('끄기', turnOff, { class: 'quiet', 'data-k': 'off' }));
  }
  const refused = (seen.state?.requests || []).find(r => r.id === own.id)?.error;
  if (me.error || (step === 'off' && refused)) say(me.error || refused, { class: 'note', role: 'alert' });
  if (acts.childNodes.length) rows.push(acts);
  return { step, rows };
}
function deadline(a, today) {
  const li = node('li', null, a.sent ? { class: 'sent' } : {}), box = node('div'), acts = node('div', null, { class: 'acts' });
  box.append(node('b', a.name), node('span', a.role || ''), node('small', [a.closes, a.memo].filter(Boolean).join(', ')));
  for (const [url, label] of [[a.draft, '초안 열기'], [a.link, '공고 보기']]) if (/^https:\/\//.test(url || '')) acts.append(node('a', label, { href: url, ...out }));
  const done = node('button', a.going ? 'PC에 전하는 중' : a.sent ? '아직 안 냈어요' : '지원했어요', { type: 'button' });
  done.disabled = Boolean(a.going || me.busy);
  done.onclick = () => run('mark', async () => {
    const id = newId('apply'), sent = !a.sent;
    await seen.send({ v: 1, id, act: sent ? 'sent' : 'open', name: a.name, role: a.role || '', due: a.due, link: a.link || '' });
    keep({ marks: { ...mine().marks, [a.id]: { sent, id } } });
  });
  if (!a.fixed) acts.append(done);                                            // past 지원 the company has it
  box.append(acts);
  li.append(node('strong', a.sent ? '냈어요' : a.left, a.soon ? { class: 'soon' } : {}), box);
  return li;
}
function draw() {
  const today = seen.state?.home?.today || '', { step, rows } = card(), { list, marks } = deadlineRows(seen.state, mine().marks, today);
  if (JSON.stringify(marks) !== JSON.stringify(mine().marks || {})) keep({ marks });
  $('#due-home').hidden = step !== 'off' || !list.some(a => !a.sent);
  const key = JSON.stringify([rows.map(r => r.outerHTML), list, me.busy]);
  if (key !== me.drawn) {                                                     // a look that found nothing new leaves the focus alone
    me.drawn = key;
    const held = document.activeElement?.closest?.('#alerts') ? document.activeElement.dataset.k : '';
    $('#alerts').replaceChildren(...rows); $('#deadlines').replaceChildren(...list.map(a => deadline(a, today)));
    if (held) $('#alerts [data-k]')?.focus({ preventScroll: true });
  }
  return step;
}
/* `send` is the gate's: it goes to the private repository, like every other request. */
export function drawAlerts(state, send) {
  Object.assign(seen, { state, send });
  $('#alerts').hidden = !state;
  if (state) mend(draw());
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (/^#(job\/\d{1,9}|[a-z]{1,12}(\/[a-z]{1,12})?)$/.test(e.data?.go)) location.hash = e.data.go; });
