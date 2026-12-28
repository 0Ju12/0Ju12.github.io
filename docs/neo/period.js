// How far back the PC collects: 유튜브 and GitHub each have a period, shown in their own part of 실험실 and changed there.
// The PC keeps the period (collect_period.py). A change is one small request file; until the PC names it, it is only on its way.
import { pcStatus, when, number } from './core.js';
import { $, node } from './dom.js';

const KEY = 'neo.phone.period', DAY = 864e5, PRESETS = [[3, '3일'], [7, '1주'], [14, '2주'], [30, '1개월'], [90, '3개월']];
const MONTHS = { 30: '1개월', 60: '2개월', 90: '3개월', 180: '6개월', 365: '1년' };
export const seoul = (now = Date.now(), back = 0) => new Date(now + 9 * 3600e3 - back * DAY).toISOString().slice(0, 10);
const spoken = (day, now) => (day.slice(0, 4) === seoul(now).slice(0, 4) ? '' : +day.slice(0, 4) + '년 ') + `${+day.slice(5, 7)}월 ${+day.slice(8)}일`;
export function label(choice, now = Date.now()) {
  if (!choice) return '';
  if (choice.days) return '최근 ' + (MONTHS[choice.days] || (choice.days % 7 === 0 && choice.days < 60 ? choice.days / 7 + '주' : choice.days + '일'));
  return `${spoken(choice.start, now)}부터` + (choice.end ? ` ${spoken(choice.end, now)}까지` : '');
}
export const same = (a, b) => Boolean(a) === Boolean(b) && (a?.days || 0) === (b?.days || 0) && (a?.start || '') === (b?.start || '') && (a?.end || '') === (b?.end || '');
export function problem(choice, now = Date.now()) {
  if (choice.days) return '';
  const today = seoul(now);
  if (!choice.start) return '시작일을 골라 주세요.';
  if (choice.start > today || (choice.end || '') > today) return '오늘보다 뒤의 날짜는 고를 수 없어요.';
  if (choice.end && choice.start > choice.end) return '시작일이 종료일보다 늦어요.';
  return choice.start < seoul(now, 365) ? '시작일은 1년 전까지 고를 수 있어요.' : '';
}
// Videos the PC knows and has not analysed yet, by publication day: how many would the period hold?
export function held(days, choice, now = Date.now()) {
  const from = choice.days ? seoul(now, choice.days - 1) : choice.start, to = choice.end || seoul(now);
  return Object.entries(days || {}).reduce((n, [day, count]) => n + (day >= from && day <= to ? count : 0), 0);
}
// The number begins with the time, so the PC takes two changes in the order they were made.
export const periodRequest = (source, choice, now = Date.now(), random = crypto.randomUUID().slice(0, 8)) =>
  ({ v: 1, id: `period-${String(now).padStart(13, '0')}-${random}`, source, ...(choice.days ? { days: choice.days } : { start: choice.start, end: choice.end || null }) });
// What became of a change that this phone sent. A PC that was on for an hour after it and says nothing never got it.
export function progress(mine, state) {
  if (!mine) return '';
  const answer = (state?.requests || []).find(r => r.id === mine.id);
  return answer ? answer.error || 'taken' : Date.parse(state?.pc?.seen) - mine.at > 3600e3 ? 'lost' : 'going';
}

const mine = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const keep = value => localStorage.setItem(KEY, JSON.stringify(value));
export const forgetPeriods = () => localStorage.removeItem(KEY);
const HOW = {
  youtube: { presets: PRESETS, title: '언제 올라온 영상까지 분석할까요?', unset: '2주 (기본값)',
    effect: (v, pick) => [`분석할 영상 ${number(held(v.days, pick))}개`, '하나씩 분석하고, AI 한도의 95%에서 멈춰요.'],
    hint: '유튜브는 채널마다 최근 영상 15개쯤만 알려 줘요. 그보다 오래된 영상은 네오가 이미 찾아 둔 것만 들어가요. 기간 밖의 영상과 끝난 분석은 지워지지 않아요.' },
  github: { presets: PRESETS.slice(1), title: '언제 만든 저장소까지 새로 나온 것으로 볼까요?', unset: '1주 (기본값)',
    effect: v => [v.next ? '다음 수집부터 적용돼요' : '수집을 다시 켜면 적용돼요', v.next ? when(v.next) + '에 모아요.' : ''],
    hint: '“새로 나온 것”에만 쓰여요. 오늘과 이번 주 순위의 기간은 GitHub가 정해요.' },
};
const on = { youtube: {}, github: {} }, seen = { desk: null, state: null };

function draw(source) {
  const host = $('#period-' + source), view = seen.desk?.collect?.[source], me = on[source], how = HOW[source];
  host.hidden = !seen.desk;
  if (!view) {                                                                // a PC older than this setting sends none
    me.drawn = '';
    host.replaceChildren(node('p', '수집 기간은 PC의 네오를 새 버전으로 바꾸면 여기서 고를 수 있어요.', { class: 'muted' }));
    return;
  }
  const sent = mine()[source], step = progress(sent, seen.state), going = step === 'going', pcOn = pcStatus(seen.state).on;
  const { drawn, ...mark } = me, key = JSON.stringify([view, mark, sent, step, pcOn, seoul()]);
  if (drawn === key) return;                                                  // an open date picker and the focus are left alone
  const held = host.contains(document.activeElement) ? document.activeElement.dataset.k : '';
  const set = change => { Object.assign(me, change); draw(source); };
  const button = (k, text, press, attrs = {}) => { const b = node('button', text, { type: 'button', 'data-k': k, ...attrs }); b.onclick = press; return b; };
  const head = node('div', null, { class: 'period-now' }), words = node('p');
  words.append(node('span', '수집 기간'), node('b', label(view.choice) || how.unset));
  head.append(words, button('open', me.open ? '닫기' : '바꾸기', () => { if (step && !going) { const left = mine(); delete left[source]; keep(left); } set({ open: !me.open, pick: null, error: '' }); }, { class: 'quiet', 'aria-expanded': String(Boolean(me.open)) }));
  const rows = [head];
  if (going) rows.push(node('p', `새 기간을 보냈어요(${label(sent.choice)}). ${pcOn ? 'PC가 곧 받아요.' : 'PC를 켜면 바뀌어요.'}`, { class: 'period-going', role: 'status' }));
  else if (step === 'lost') rows.push(node('p', '바꾼 기간이 PC에 닿지 않았어요. 다시 골라 주세요.', { class: 'note', role: 'status' }));
  else if (step && step !== 'taken') rows.push(node('p', step, { class: 'note', role: 'status' }));
  if (me.open) {
    const base = going ? sent.choice : view.choice, pick = me.pick || base, dates = Boolean(pick && !pick.days), chips = node('div', null, { class: 'chips', role: 'group', 'aria-label': how.title });
    rows.push(node('h3', how.title));
    for (const [days, text] of how.presets) chips.append(button('d' + days, text, () => set({ pick: { days }, error: '' }), { 'aria-pressed': String(pick?.days === days) }));
    chips.append(button('dates', '날짜로', () => set({ pick: dates ? pick : { start: seoul(Date.now(), 29), end: null }, error: '' }), { 'aria-pressed': String(dates) }));
    rows.push(chips);
    if (dates) {
      const pair = node('div', null, { class: 'period-dates' });
      for (const [k, text] of [['start', '시작일'], ['end', '종료일']]) {
        const box = node('label', text), input = node('input', null, { type: 'date', 'data-k': k, min: seoul(Date.now(), 365), max: seoul() });
        input.value = pick[k] || ''; input.onchange = () => set({ pick: { ...pick, [k]: input.value || null }, error: '' });
        box.append(input); pair.append(box);
      }
      rows.push(pair, node('p', '종료일을 비우면 앞으로 나올 것도 계속 모아요.', { class: 'muted' }));
    }
    if (pick) {
      const wrong = problem(pick), [strong, more] = how.effect(view, pick), change = !same(pick, base);
      const effect = node('p', null, { class: 'period-effect' }); effect.append(node('b', wrong || strong), ...(wrong || !more ? [] : [node('span', more)]));
      rows.push(effect);
      const save = button('save', me.busy ? '보내는 중…' : change ? '이 기간으로 바꾸기' : going ? '바꾸는 중이에요' : '지금 쓰는 기간이에요', () => {
        const request = periodRequest(source, pick);
        set({ busy: true, error: '' });
        document.dispatchEvent(new CustomEvent('neo:period', { detail: { request, done: error => {
          if (!error) keep({ ...mine(), [source]: { id: request.id, choice: pick, at: Date.now() } });
          set(error ? { busy: false, error } : { busy: false, open: false, pick: null });
        } } }));
      });
      save.disabled = Boolean(wrong || me.busy || !change); rows.push(save);
    }
    if (me.error) rows.push(node('p', me.error, { class: 'note', role: 'alert' }));
    rows.push(node('p', how.hint, { class: 'muted' }));
  }
  me.drawn = key;
  host.replaceChildren(...rows);
  if (held) (host.querySelector(`[data-k="${held}"]:not(:disabled)`) || host.querySelector('[data-k=open]'))?.focus({ preventScroll: true });
}
// Draws both, and says whether the PC has just taken a change: its new records are then worth fetching at once.
export function drawPeriods(desk, state) {
  Object.assign(seen, { desk, state });
  let taken = false;
  const left = mine();
  for (const source of Object.keys(HOW)) if (progress(left[source], state) === 'taken') { delete left[source]; taken = true; }
  if (taken) keep(left);
  for (const source of Object.keys(HOW)) draw(source);
  return taken;
}
