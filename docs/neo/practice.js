// 준비 inside NEO on the phone. NEO keeps the menu; the practice tools are the /study/ page of this same site in a
// frame, so they read and write the very records this browser already has. Nothing is copied or moved.
import { $, node } from './dom.js';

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
  skin.textContent = ':root,:root[data-theme]{' + Object.entries(COLORS).map(([k, v]) => `--${k}:${from.getPropertyValue('--' + v).trim()}!important`).join(';') +
    ';color-scheme:' + (light ? 'light' : 'dark') + '}header.top,#subnav,.storage-bar{display:none!important}main#app{padding:4px 16px 40px}.back{display:none!important}';
  doc.head.append(skin);
}
function follow() {
  // Following a link inside the tool moves NEO's menu and address along, so 뒤로 and a reload land on the same page.
  dress();
  const w = frame.contentWindow;
  w.addEventListener('hashchange', follow);        // unlocking rewrites the page and drops listeners; adding the same one twice is one
  if (!w.location.pathname.endsWith('/study/index.html') || inside()?.getElementById('box')) return;
  const route = w.location.hash.replace(/^#\/?/, '');
  if (!location.hash.startsWith('#prep') || !toolOf(HEAD + route) || route === toolOf(location.hash) || asked) return;
  history.replaceState(null, '', HEAD + route); menu(route);
}
function open(route) {
  const target = '../study/index.html#/' + route;
  if (!frame) {
    frame = node('iframe', null, { id: 'practice-frame', title: '준비 도구', allow: 'microphone; clipboard-write', src: target });
    frame.addEventListener('load', () => { asked = null; follow(); });
    $('#practice-room').append(frame); return;
  }
  const w = frame.contentWindow, doc = inside();
  if (doc && !doc.getElementById('box') && w.location.pathname.endsWith('/study/index.html')) { if (w.location.hash.replace(/^#\/?/, '') !== route) w.location.hash = '#/' + route; }
  else { asked = route; frame.src = target; }      // a lecture note, or still locked: load the page at the right place
}
function menu(route) {
  const { group, base } = groupOf(route);
  $('#room-tabs').replaceChildren(...TABS.map(([key, label]) => node('a', label, { href: key === 'today' ? '#prep' : HEAD + GROUPS[key][0][0], ...(key === group ? { 'aria-current': 'page' } : {}) })));
  $('#room-subs').replaceChildren(...(GROUPS[group] || []).map(([key, label]) => node('a', label, { href: HEAD + key, ...(key === base ? { 'aria-current': 'page' } : {}) })));
  $('#room-subs').hidden = group === 'today';
  const on = $('#room-subs [aria-current]'); if (on) $('#room-subs').scrollLeft = Math.max(0, on.offsetLeft - 60);
}
/* Called on every move. True when the tool covers the screen and the rest of 준비 should stay hidden. */
export function drawRoom(onPrep, connected) {
  const route = toolOf(location.hash), tool = onPrep && Boolean(route || !connected);
  $('#room').hidden = !onPrep; $('#practice-room').hidden = !tool;
  document.body.classList.toggle('tool', tool);
  if (onPrep) menu(route);
  if (tool) open(route);
  return tool;
}
addEventListener('message', e => { if (frame && e.source === frame.contentWindow && e.origin === location.origin && e.data?.type === 'prep:ready') follow(); });
