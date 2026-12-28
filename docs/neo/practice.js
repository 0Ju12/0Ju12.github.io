// 준비 inside NEO on the phone. NEO keeps the menu; the practice tools run in a frame on this same site, so they read
// and write the very records this browser already has. Their content lives in the private store (prep-store.js) and
// opens with NEO's key alone. A new edition moves there by itself; there is no password and no other page.
import { $, node } from './dom.js';
import { prepStore, shelf, readRecords, addExtra, digest } from './prep-store.js';

export const GROUPS = {
  study: [['cs', 'CS 루틴'], ['notes', '강의 노트'], ['quiz', '문제'], ['review', '복습'], ['weakness', '취약점 복습'], ['algo', '알고리즘'], ['boj', '백준'], ['sql', 'SQL 실습'], ['sql-exam', 'SQL 모의시험'], ['ncs', '인적성'], ['glossary', '용어 사전'], ['exam', '모의고사'], ['study', '한눈에']],
  interview: [['deep', '심화 면접'], ['questions', '질문 은행'], ['mock', '모의 면접'], ['drafts', '내 답변 정리'], ['defense', '프로젝트 방어'], ['decks', '발표'], ['opic-exam', 'OPIc'], ['speak', '말하기 분석']],
  apply: [['board', '지원 현황'], ['essay', '자소서'], ['jobs', '공채 정보'], ['career', '지원 준비'], ['cv', '맞춤 이력서'], ['packet', '포트폴리오 구성'], ['evidence', '증빙 점검'], ['submissions', '제출본 보관']],
  log: [['log', '기록·백업'], ['cloud', '동기화'], ['sources', '자료 현황']] };
const TABS = [['today', '오늘'], ['study', '공부'], ['interview', '면접'], ['apply', '지원'], ['log', '기록']];
const ALIAS = { cards: 'notes', deck: 'decks', opic: 'opic-exam', tools: 'log' };
const HEAD = '#prep/t/';
/* '#prep/t/mock' -> 'mock'; '' for every other address, and for one that is not a prep page. */
export function toolOf(hash) {
  const route = hash.startsWith(HEAD) ? hash.slice(HEAD.length) : '';
  return /^[a-z-]{1,24}(?:\/[^\s<>"']{0,200})?$/.test(route) ? route : '';
}
export function groupOf(route) {
  const base = ALIAS[route.split('/')[0]] || route.split('/')[0];
  for (const g in GROUPS) if (GROUPS[g].some(x => x[0] === base)) return { group: g, base };
  return { group: 'today', base: '' };
}

const COLORS = { bg: 'bg', card: 'panel', soft: 'panel', text: 'text', muted: 'muted', faint: 'muted', line: 'line', ink: 'accent', 'on-ink': 'ink', hero: 'panel', 'on-hero': 'text', gold: 'off', mid: 'off', ok: 'on', bad: 'bad', acc: 'accent' };
let frame = null, asked = null;
const inside = () => { try { return frame.contentWindow.document; } catch { return null; } };
/* The tool wears NEO's colours and leaves out its own header, menu and save bar. */
function dress() {
  const doc = inside();
  if (!doc?.head || doc.getElementById('neo-skin')) return;
  const skin = doc.createElement('style'), from = getComputedStyle(document.documentElement), light = !getComputedStyle(document.documentElement).colorScheme.includes('dark');
  skin.id = 'neo-skin';
  doc.documentElement.dataset.theme = light ? 'light' : 'dark';        // the tool's own dark default would leave dark patches on a light phone
  skin.textContent = ':root,:root[data-theme]{' + Object.entries(COLORS).map(([k, v]) => `--${k}:${from.getPropertyValue('--' + v).trim()}!important`).join(';') +
    ';' + ['ink', 'gold', 'ok', 'bad', 'mid'].map(k => `--${k}-soft:color-mix(in srgb,var(--${k}) 14%,var(--card))!important`).join(';') +
    ';color-scheme:' + (light ? 'light' : 'dark') + '}header.top,#subnav,.storage-bar{display:none!important}main#app{padding:4px 16px 40px}.back{display:none!important}';
  doc.head.append(skin);
}
let opened = false;                                 // true once this phone holds the content
const PAGE = '../prep/index.html', onPage = w => w.location.pathname.endsWith('/prep/index.html');
function follow() {
  // Following a link inside the tool moves NEO's menu and address along, so 뒤로 and a reload land on the same page.
  dress();
  const w = frame.contentWindow;
  w.addEventListener('hashchange', follow);        // adding the same one twice is one
  if (!onPage(w)) return;
  const route = w.location.hash.replace(/^#\/?/, '');
  if (!location.hash.startsWith('#prep') || !toolOf(HEAD + route) || route === toolOf(location.hash) || asked) return;
  history.replaceState(null, '', HEAD + route); menu(route);
}
function open(route) {
  if (!opened) return;
  const target = PAGE + '#/' + route;
  if (!frame) {
    frame = node('iframe', null, { id: 'practice-frame', title: '준비 도구', allow: 'microphone; clipboard-write', src: target });
    frame.addEventListener('load', () => { asked = null; follow(); });
    $('#practice-room').append(frame); return;
  }
  const w = frame.contentWindow, doc = inside();
  if (doc && onPage(w)) { if (w.location.hash.replace(/^#\/?/, '') !== route) w.location.hash = '#/' + route; }
  else { asked = route; frame.src = target; }      // a lecture note: load the page at the right place
}

// ---- One line under the menu: what NEO is doing with the prep space, only while there is something to say ----------
function say(text = '') {
  let p = $('#prep-move');
  if (!p) { p = node('p', null, { id: 'prep-move', role: 'status' }); $('#room').append(p); }
  p.hidden = !text; p.textContent = text;
}

// ---- The move and the records -----------------------------------------------------------------------------------------
const DEVICE = 'neo.device', KEPT = 'neo.prep.kept';
let store = null, repoNow = null, moving = null, tried = false, incoming = [], timer = 0;
function device() {
  let id = localStorage.getItem(DEVICE);
  if (!/^phone-[a-z0-9]{12}$/.test(id || '')) { id = 'phone-' + [...crypto.getRandomValues(new Uint8Array(12))].map(b => (b % 36).toString(36)).join(''); localStorage.setItem(DEVICE, id); }
  return id;
}
const box = async name => { const r = await fetch('../prep/box/' + name + '.json', { cache: 'no-cache' }); if (!r.ok) throw new Error('새 내용을 받지 못했어요.'); return r.text(); };
// What already arrived, so a move cut short by a locked phone goes on from there.
const memo = { read() { try { return JSON.parse(localStorage.getItem('neo.prep.moving')) || {}; } catch { return {}; } }, write: v => localStorage.setItem('neo.prep.moving', JSON.stringify(v)) };
async function ready() {
  const reg = await navigator.serviceWorker.register('../prep/sw.js', { scope: '../prep/' });
  const w = reg.active || reg.waiting || reg.installing;
  if (w.state !== 'activated') await new Promise((ok, no) => { w.addEventListener('statechange', () => { if (w.state === 'activated') ok(); if (w.state === 'redundant') no(new Error('준비 공간을 여는 부품을 켜지 못했어요.')); }); if (w.state === 'activated') ok(); });
}
function start() {
  if (opened) return;
  opened = true;
  const route = toolOf(location.hash); if (route) open(route);
}
/* This device's records go to its own file in the private store. Other devices' files are only read. */
async function keepRecords(mine = store) {
  clearTimeout(timer); timer = 0;
  const records = readRecords(); if (!mine || !records) return;
  const { updatedAt, ...rest } = records.state, mark = await digest(new TextEncoder().encode(JSON.stringify([rest, records.extra])));
  if (localStorage.getItem(KEPT) === mark) return;
  await mine.keep(device(), { v: 1, device: device(), at: new Date().toISOString(), ...records });
  if (mine === store) localStorage.setItem(KEPT, mark);
}
function keepSoon(ms = 60000) { if (store && opened && !timer) timer = setTimeout(() => keepRecords().catch(() => { /* still on this phone; the next change tries again */ }), ms); }
function giveRecords() {
  if (!incoming.length || !frame) return;
  for (const r of incoming.splice(0)) frame.contentWindow.postMessage({ type: 'prep:restore', state: r.state }, location.origin);
}
async function settle(repo) {
  const mine = store = prepStore(repo), current = () => store === mine, count = word => (i, n) => { if (current()) say(i < n ? `${word} ${i} / ${n}` : ''); };
  const held = await shelf.has();
  if (held) { await ready(); if (!current()) return; start(); }
  try {
    let edition = await mine.edition();
    const first = !edition, site = await box('edition').then(JSON.parse).catch(e => { if (first) throw e; return null; });
    if (!current()) return;
    if (site && edition?.version !== site.version) {
      try { edition = await mine.moveIn(site, box, first ? count('준비 공간을 네오로 옮기는 중') : () => {}, undefined, memo); }
      catch (e) { if (first) throw e; }            // the edition NEO already has keeps working
    }
    if (!current()) return;
    if (held?.version !== edition.version) { await shelf.fill(mine, edition, held ? () => {} : count('준비 공간을 이 폰에 받는 중')); if (!current()) { await shelf.clear(); return; } }
    if (!held) { await ready(); if (!current()) return; }
    const others = await mine.others(device());
    if (!current()) return;
    for (const r of others) addExtra(r.extra);
    incoming = others; start();
    if (inside()?.getElementById('app')) giveRecords();
    await keepRecords(mine);
    if (current() && first) say(`다 옮겼어요. 파일 ${Object.keys(edition.files).length}개와 연습 기록이 네오에 있어요.`);
  } catch (e) {
    if (!current()) { if (!repoNow) await shelf.clear(); return; }
    moving = null;                                 // opening 준비 again tries again and goes on from what arrived
    say(held ? '' : '준비 공간을 아직 옮기지 못했어요. ' + (e.message || '') + ' 준비를 다시 열면 이어서 해요.');
  }
}
/* The key left this phone: so does the prep content. The records stay where they always were, in this browser. */
export async function leavePrep() {
  store = repoNow = moving = null; incoming = []; clearTimeout(timer); timer = 0; localStorage.removeItem(KEPT); say();
  opened = false; if (frame) { frame.remove(); frame = null; }
  try { await shelf.clear(); } catch { /* nothing kept */ }
}
function menu(route) {
  const { group, base } = groupOf(route);
  $('#room-tabs').replaceChildren(...TABS.map(([key, label]) => node('a', label, { href: key === 'today' ? '#prep' : HEAD + GROUPS[key][0][0], ...(key === group ? { 'aria-current': 'page' } : {}) })));
  $('#room-subs').replaceChildren(...(GROUPS[group] || []).map(([key, label]) => node('a', label, { href: HEAD + key, ...(key === base ? { 'aria-current': 'page' } : {}) })));
  $('#room-subs').hidden = group === 'today';
  const on = $('#room-subs [aria-current]'); if (on) $('#room-subs').scrollLeft = Math.max(0, on.offsetLeft - 60);
}
/* Called on every move. True when the tool covers the screen and the rest of 준비 should stay hidden. */
export function drawRoom(onPrep, repo) {
  const route = toolOf(location.hash), tool = onPrep && Boolean(route);
  if (repo !== repoNow) { store = moving = null; tried = false; repoNow = repo; opened = false; if (frame) { frame.remove(); frame = null; } }
  // It begins as soon as NEO is connected, whatever tab is open; after a failure, opening 준비 tries again.
  if (repo && !moving && (onPrep || !tried)) { tried = true; moving = settle(repo).catch(() => { if (repoNow === repo) { moving = null; say('준비 공간을 열지 못했어요. 준비를 다시 열어 주세요.'); } }); }
  $('#room').hidden = !onPrep; $('#practice-room').hidden = !tool;
  document.body.classList.toggle('tool', tool);
  if (onPrep) menu(route);
  if (tool) open(route);
  return tool;
}
addEventListener('message', e => {
  if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin) return;
  if (e.data?.type === 'prep:ready') { follow(); giveRecords(); }
  if (e.data?.type === 'prep:state') keepSoon();
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && opened) keepRecords().catch(() => {}); });
