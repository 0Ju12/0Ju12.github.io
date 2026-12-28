// 예약 on the phone: the card under the request box, what is planned, and what came due. later.js reads the words and draws;
// here is what only the phone needs: a press goes to the PC like every request, and until the PC names it, it is on its way.
import { pcStatus } from './core.js';
import { $ } from './dom.js';
import { alertsOn } from './alerts.js';
import { laterCard, drawLater, nextAt } from './later.js';

const KEY = 'neo.phone.later', mine = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const keep = list => localStorage.setItem(KEY, JSON.stringify(list.slice(-40)));
export const forgetPlans = () => localStorage.removeItem(KEY);
// What the lists show: the PC's own plans, those on their way to it, and why one was refused.
export function planView(state, left) {
  const answered = new Map((state?.requests || []).map(r => [r.id, r])), view = state?.later || { rings: [], items: [] };
  const going = left.filter(r => !answered.has(r.id)), refused = left.filter(r => answered.get(r.id)?.error);
  const adding = going.filter(r => r.act === 'add').map(r => ({ ...r, next: new Date(nextAt(r)).toISOString() }));
  return { going, refused, view: { rings: view.rings || [], items: [...(view.items || []), ...adding.filter(a => !(view.items || []).some(x => x.id === a.id))] },
    busy: [...going.map(r => r.act === 'off' ? r.item : r.act === 'add' ? '' : String(r.ring)).filter(Boolean)], added: adding.map(a => a.id) };
}
const seen = { state: null, send: null };
let card = null;
async function send(request) {
  await seen.send(request);
  keep([...mine().filter(r => r.id !== request.id), request]); draw();
}
function draw() {
  const { going, refused, view, busy, added } = planView(seen.state, mine()), answered = new Set((seen.state?.requests || []).map(r => r.id));
  if (mine().some(r => answered.has(r.id) && !refused.includes(r))) keep([...going, ...refused]);
  const how = { act: send, open: job => '#job/' + job, going: busy, added };
  drawLater($('#later-list'), view, how); drawLater($('#later-home'), { rings: view.rings, items: [] }, how);
  const no = $('#later-refused'); no.hidden = !refused.length; no.replaceChildren(...refused.map(r => { const p = document.createElement('p'); p.textContent = `${r.text ? r.text + ': ' : ''}${answeredError(r.id)}`; return p; }));
  if (refused.length) { const b = document.createElement('button'); b.type = 'button'; b.className = 'quiet'; b.textContent = '확인했어요'; b.onclick = () => { keep(mine().filter(r => !refused.some(x => x.id === r.id))); draw(); }; no.append(b); }
}
const answeredError = id => (seen.state?.requests || []).find(r => r.id === id)?.error || '';
/* how: () -> {mode, web, files, bad}; clear: the words are planned, so the request box is emptied. */
export function drawPlans(state, sendSmall, how, clear) {
  Object.assign(seen, { state, send: sendSmall });
  const ready = state?.capabilities?.later === true;
  $('#later-open').hidden = !ready; if (!ready) { for (const id of ['#later-card', '#later-list', '#later-home', '#later-refused']) $(id).hidden = true; return; }
  if (!card) {
    card = laterCard($('#later-card'), { here: 'phone', how, send, sent: clear,
      note: () => !pcStatus(seen.state).on ? 'PC를 켜면 예약돼요.' : alertsOn(seen.state) ? '폰으로 알려 드려요. 그때 PC가 켜져 있어야 해요.' : '폰 알림이 꺼져 있어요. 준비 화면의 폰 알림을 켜면 그때 폰이 울려요.' });
    $('#task').addEventListener('input', () => card.read($('#task').value));
    $('#later-open').onclick = () => card.read($('#task').value, true);
  }
  draw();
}
export const readTask = () => card?.read($('#task').value);
export function openPlans() {                                                  // #ask/later: from a note on the phone, or from 할 수 있는 일
  const list = $('#later-list');
  if (list.querySelector('.later-rings') || !card) list.scrollIntoView({ block: 'center' }); else { card.read($('#task').value, true); $('#later-card').scrollIntoView({ block: 'center' }); }
}
export const againPlans = () => card?.again();
