// 준비 inside NEO on the phone. NEO keeps the menu; the practice tools run in a frame on this same site, so they read
// and write the very records this browser already has. Their content lives in the private store (prep-store.js) and
// opens with NEO's key alone. Until it has moved there, the locked page is shown and asks for its password once.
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
// Where the tools come from: 'prep' (NEO's own copy), 'study' (the old locked page), or '' while NEO is looking.
let place = '';
const page = () => `../${place}/index.html`;
const onPage = w => /\/(?:prep|study)\/index\.html$/.test(w.location.pathname);
function follow() {
  // Following a link inside the tool moves NEO's menu and address along, so 뒤로 and a reload land on the same page.
  dress();
  const w = frame.contentWindow;
  w.addEventListener('hashchange', follow);        // unlocking rewrites the page and drops listeners; adding the same one twice is one
  if (!onPage(w) || inside()?.getElementById('box')) return;
  const route = w.location.hash.replace(/^#\/?/, '');
  if (!location.hash.startsWith('#prep') || !toolOf(HEAD + route) || route === toolOf(location.hash) || asked) return;
  history.replaceState(null, '', HEAD + route); menu(route);
}
function open(route) {
  if (!place) return;
  const target = page() + '#/' + route;
  if (!frame) {
    frame = node('iframe', null, { id: 'practice-frame', title: '준비 도구', allow: 'microphone; clipboard-write', src: target });
    frame.addEventListener('load', () => { asked = null; follow(); });
    $('#practice-room').append(frame); return;
  }
  const w = frame.contentWindow, doc = inside();
  if (doc && !doc.getElementById('box') && w.location.pathname.endsWith(`/${place}/index.html`)) { if (w.location.hash.replace(/^#\/?/, '') !== route) w.location.hash = '#/' + route; }
  else { asked = route; frame.src = target; }      // a lecture note, or still locked: load the page at the right place
}

// ---- One line under the menu: what NEO is doing with the prep space, only while there is something to say ----------
function say(text = '', link) {
  let p = $('#prep-move');
  if (!p) { p = node('p', null, { id: 'prep-move', role: 'status' }); $('#room').append(p); }
  p.hidden = !text; p.replaceChildren(text, ...(link ? [' ', node('a', link[0], { href: link[1] })] : []));
}

// ---- The move and the records -----------------------------------------------------------------------------------------
const DEVICE = 'neo.device', KEPT = 'neo.prep.kept';
let store = null, repoNow = null, moving = null, incoming = [], timer = 0;
function device() {
  let id = localStorage.getItem(DEVICE);
  if (!/^phone-[a-z0-9]{12}$/.test(id || '')) { id = 'phone-' + [...crypto.getRandomValues(new Uint8Array(12))].map(b => (b % 36).toString(36)).join(''); localStorage.setItem(DEVICE, id); }
  return id;
}
/* The old page leaves the key it made from the password; the password itself never reaches NEO. */
function oldKey(salt) { const k = 'study-key:' + salt; return sessionStorage.getItem(k) || localStorage.getItem(k) || ''; }
const published = async () => { const r = await fetch('../study/edition.json', { cache: 'no-cache' }); if (!r.ok) return null; const e = await r.json(); return e && typeof e.files === 'object' ? e : null; };
const lockedText = async path => { const r = await fetch('../study/' + path, { cache: 'no-cache' }); if (!r.ok) throw new Error('옛 준비 공간에서 파일을 받지 못했어요.'); return r.text(); };
async function ready() {
  const reg = await navigator.serviceWorker.register('../prep/sw.js', { scope: '../prep/' });
  const w = reg.active || reg.waiting || reg.installing;
  if (w.state !== 'activated') await new Promise((ok, no) => { w.addEventListener('statechange', () => { if (w.state === 'activated') ok(); if (w.state === 'redundant') no(new Error('준비 공간을 여는 부품을 켜지 못했어요.')); }); if (w.state === 'activated') ok(); });
}
function goTo(where) {
  if (place === where) return;
  place = where;
  if (frame) { frame.remove(); frame = null; }
  const route = toolOf(location.hash); if (route || !repoNow) open(route);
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
function keepSoon(ms = 60000) { if (store && place === 'prep' && !timer) timer = setTimeout(() => keepRecords().catch(() => { /* still on this phone; the next change tries again */ }), ms); }
function giveRecords() {
  if (!incoming.length || !frame || place !== 'prep') return;
  for (const r of incoming.splice(0)) frame.contentWindow.postMessage({ type: 'prep:restore', state: r.state }, location.origin);
}
async function settle(repo) {
  const mine = store = prepStore(repo), current = () => store === mine, count = word => (i, n) => { if (current()) say(i < n ? `${word} ${i} / ${n}` : ''); };
  let held = await shelf.has();
  if (held) { await ready(); if (!current()) return; goTo('prep'); }
  try {
    let edition = await mine.edition(), site = await published();
    const first = !edition, key = site && (edition?.salt === site.salt ? edition.key : '') || (site ? oldKey(site.salt) : '');
    if (!current()) return;
    if (first && !key) {
      if (site) say('마지막으로 한 번만 비밀번호를 넣어 주세요. 그다음부터는 비밀번호 없이 열려요.', toolOf(location.hash) ? null : ['넣으러 가기', HEAD + 'deep']);
      goTo('study'); return;
    }
    if (site && key && edition?.version !== site.version) {
      try { edition = await mine.moveIn(site, key, lockedText, first ? count('준비 공간을 네오로 옮기는 중') : () => {}); }
      catch (e) {                                  // the edition NEO already has keeps working
        if (first) throw e;
        if (current() && e.name === 'OperationError') say('새 내용이 나왔는데 옛 비밀번호로 열리지 않아요. 지금 있는 내용은 그대로 쓸 수 있어요.');
      }
    }
    if (!current()) return;
    if (edition && held?.version !== edition.version) { await shelf.fill(mine, edition, held ? () => {} : count('준비 공간을 이 폰에 받는 중')); if (!current()) { await shelf.clear(); return; } }
    if (!held) { await ready(); if (!current()) return; }
    const others = await mine.others(device());
    if (!current()) return;
    for (const r of others) addExtra(r.extra);
    incoming = others; goTo('prep');
    if (inside()?.getElementById('app')) giveRecords();
    await keepRecords(mine);
    if (current() && first) say(`다 옮겼어요. 파일 ${Object.keys(edition.files).length}개와 연습 기록이 네오에 있어요.`);
  } catch (e) {
    if (!current()) { if (!repoNow) await shelf.clear(); return; }
    if (held) { say(); return; }                   // offline, or GitHub is slow: what this phone holds is enough
    say('준비 공간을 아직 옮기지 못했어요. ' + (e.message || '')); goTo('study');
  }
}
/* The key left this phone: so does the prep content. The records stay where they always were, in this browser. */
export async function leavePrep() {
  store = repoNow = moving = null; incoming = []; clearTimeout(timer); timer = 0; localStorage.removeItem(KEPT); say();
  goTo('study');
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
  const route = toolOf(location.hash), tool = onPrep && Boolean(route || !repo);
  if (repo !== repoNow) { store = null; moving = null; repoNow = repo; place = ''; if (frame) { frame.remove(); frame = null; } }
  if (!repo) place = 'study';
  else if (onPrep && !moving) moving = settle(repo).catch(() => { if (repoNow === repo) { say('준비 공간을 여는 데 실패했어요. 옛 화면을 보여 드려요.'); goTo('study'); } });
  $('#room').hidden = !onPrep; $('#practice-room').hidden = !tool;
  document.body.classList.toggle('tool', tool);
  if (onPrep) menu(route);
  if (tool) open(route);
  return tool;
}
addEventListener('message', e => {
  if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin) return;
  if (e.data?.type === 'prep:ready') {
    follow();
    // The locked page has just been opened with the password: the move can begin.
    if (place === 'study' && repoNow && store) moving = settle(repoNow).catch(() => {});
    else giveRecords();
  }
  if (e.data?.type === 'prep:state') keepSoon();
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && place === 'prep') keepRecords().catch(() => {}); });
