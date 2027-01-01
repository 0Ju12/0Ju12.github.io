// Search over search.json (phone_search.py on the PC writes it). The words never leave the phone.
import { find, marked, snippet, monthsOf, dayText, number } from './core.js';
import { $, node, article } from './dom.js';

const PAGE = 30, RECENT = 8, ORDER = ['업무', '메모', '위키', '저널', '지원', '내 정보'];
let index = null, state = null, problem = null, kind = '', month = '', shown = PAGE;
export function giveSearch(next, now, wrong = null) { index = next; state = now; if (wrong !== null) problem = wrong; }

const today = () => state?.home?.today || new Date().toISOString().slice(0, 10);
const words = (el, text, terms) => { el.append(...marked(text, terms).map(p => p.on ? node('mark', p.text) : p.text)); return el; };
const address = i => encodeURIComponent([i.k, i.d, i.t].join('/'));
function meta(i) { return [i.k, dayText(i.d), i.done && '끝냄'].filter(Boolean).join(', '); }

export function drawSearch() {
  const items = index?.items || [], query = $('#q').value.trim(), { terms, hits } = find(items, query);
  const months = monthsOf(hits, today()), some = months.filter(m => m.n).length > 1;
  if (!some || !months.some(m => m.key === month && m.n)) month = '';
  const inMonth = hits.filter(h => !month || h.item.d?.startsWith(month)), count = new Map();
  for (const h of query ? inMonth : items.map(item => ({ item }))) count.set(h.item.k, (count.get(h.item.k) || 0) + 1);
  if (!count.has(kind) || !query) kind = '';
  const list = query ? inMonth.filter(h => !kind || h.item.k === kind)
    : items.filter(i => i.d).sort((a, b) => b.d.localeCompare(a.d)).slice(0, RECENT).map(item => ({ item }));       // before a word: the newest records

  const line = $('#search-line'), picker = $('#when'), chips = $('#kinds');
  $('#search-clear').hidden = !$('#q').value;
  if (!index) {
    line.textContent = problem === null ? '기록을 불러오는 중…'
      : problem && !navigator.onLine ? '기록을 불러오지 못했어요. 인터넷에 연결한 뒤 검색을 다시 열어 주세요.'
      : problem || 'PC에서 새 버전의 네오를 켜면 여기서 찾을 수 있어요.';
  } else if (!items.length) line.textContent = '동기화된 기록이 아직 없어요. PC에서 네오를 켜고 다시 확인해 주세요.';
  else if (!query) line.textContent = `기록 ${number(items.length)}개에서 찾아요. PC가 꺼져 있어도 돼요.${index.all === false ? ' 아주 오래된 기록은 빠져 있어요.' : ''}`;
  else line.replaceChildren(node('strong', `결과 ${number(list.length)}개`), list.length ? '' : ' · 검색어를 줄이거나 바꿔 보세요.');

  picker.hidden = !some;
  if (!some) picker.replaceChildren();
  else {
    picker.replaceChildren(new Option('전체 기간', ''), ...months.filter(m => m.n).reverse().map(m =>
      new Option(`${m.key.replace('-', '.')} (${number(m.n)}개)`, m.key)));
    picker.value = month;
  }
  picker.toggleAttribute('data-active', Boolean(month));
  const rest = hits.length - months.reduce((n, m) => n + m.n, 0);
  $('#when-rest').hidden = !some || !rest;
  $('#when-rest').textContent = `날짜가 없거나 1년이 넘은 ${number(rest)}개는 전체 기간에서만 보여요.`;
  $('#filters-reset').hidden = !month && !kind;

  const kinds = [...count.keys()].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const focused = chips.contains(document.activeElement) ? document.activeElement.value : null;
  chips.hidden = !query || kinds.length < 2;
  chips.replaceChildren(...[['', '전체'], ...kinds.map(k => [k, `${k} ${count.get(k)}`])].map(([key, label]) => {
    const b = node('button', label, { type: 'button', value: key, 'aria-pressed': key === kind });
    b.onclick = () => { kind = key; shown = PAGE; drawSearch(); };
    return b;
  }));
  if (focused !== null) [...chips.children].find(b => b.value === focused)?.focus({ preventScroll: true });

  $('#hits-head').hidden = Boolean(query) || !list.length;
  const readable = new Set((state?.jobs || []).filter(j => j.detail).map(j => j.id));
  $('#hits').replaceChildren(...list.slice(0, shown).map(({ item }) => {
    const li = node('li'), a = node('a', null, { href: readable.has(item.job) ? '#job/' + item.job : item.k === '메모' && !item.x ? '#notes' : '#doc/' + address(item) });
    a.append(words(node('span'), item.t, terms), node('small', meta(item)));
    if (item.x) a.append(words(node('p'), snippet(item.x.startsWith(item.t) ? item.x.slice(item.t.length) : item.x, terms), terms));
    li.append(a); return li;
  }));
  $('#hits-more').hidden = list.length <= shown;
}

export function drawDoc(id) {
  const item = (index?.items || []).find(i => address(i) === id);
  $('#doc-title').textContent = item?.t || '기록'; $('#doc-meta').textContent = item ? meta(item) : '';
  if (!item) { $('#doc-text').replaceChildren(node('p', index ? '이 기록을 찾지 못했어요. 다시 검색해 주세요.' : '불러오는 중…', { class: 'muted' })); return; }
  article('#doc-text', item.x);
  if (item.cut) $('#doc-text').append(node('p', '글이 길어 앞부분만 보여요. 전체는 PC에서 볼 수 있어요.', { class: 'muted' }));
}

let wait = 0;
function runQuery() {
  clearTimeout(wait); wait = 0; shown = PAGE; month = ''; drawSearch();
}
$('#q').oninput = () => {
  $('#search-clear').hidden = !$('#q').value;
  clearTimeout(wait); wait = setTimeout(runQuery, 120);
};
$('#search-form').onsubmit = e => { e.preventDefault(); if (wait) runQuery(); $('#q').blur(); };
$('#search-clear').onclick = () => { $('#q').value = ''; runQuery(); $('#q').focus(); };
$('#when').onchange = e => { month = e.target.value; shown = PAGE; drawSearch(); };
$('#filters-reset').onclick = () => {
  kind = month = ''; shown = PAGE; drawSearch();
  ($('#when').hidden ? $('#kinds button') : $('#when')).focus();
};
$('#hits-more').onclick = () => {
  const first = shown;
  shown += PAGE; drawSearch();
  $('#hits').children[first]?.firstChild.focus();
};
