// 예약: "내일 9시에 서류 내라고 알려 줘" or "평일 아침 8시에 AI 뉴스 정리해 줘" becomes a time, and the person presses once to keep it.
// The same file serves the phone page (docs/neo/later.js) and the PC app (neo_later.js); change both. The words are read
// here, on the device: no model is asked and nothing is sent before the press. later.py on the PC keeps the plans.

const DAY = 864e5, SEOUL = 9 * 36e5, WEEK = '월화수목금토일';
const two = n => String(n).padStart(2, '0');
const dayOf = (now, more = 0) => new Date(now + SEOUL + more * DAY).toISOString().slice(0, 10);
const clockOf = now => new Date(now + SEOUL).toISOString().slice(11, 16);
const weekday = day => (new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7;                 // 월 = 0, as on the PC
const plus = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const moment = (day, hhmm) => Date.parse(`${day}T${hhmm}:00+09:00`);
const real = day => { const t = Date.parse(day + 'T00:00:00Z'); return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === day; };

// ---- reading the words ---------------------------------------------------------------------------------------------
const NUMBER = { 한: 1, 하나: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 열한: 11, 열두: 12 };
const NUM = '\\d{1,3}|열한|열두|열|한|두|세|네|다섯|여섯|일곱|여덟|아홉';
const PART = '새벽|아침|오전|점심|한낮|낮|오후|저녁|밤', PARTS = { 새벽: '06:00', 아침: '08:00', 오전: '09:00', 점심: '12:00', 한낮: '13:00', 낮: '13:00', 오후: '15:00', 저녁: '19:00', 밤: '22:00' };
const AFTER = '(?:\\s*(?:쯤에는|쯤에|쯤|정각에|정각|에는|에|마다))?', START = '(?<![가-힣0-9])';
const LATER = '\\s*(?:뒤|후|있다가|이따가|이따)(?:에)?(?![가-힣])';
const count = t => NUMBER[t] || Number(t);
const NEWS = /뉴스|소식|날씨|환율|시세|주가|가격|공고|채용|동향|트렌드|요약|정리|순위|정보|추천|단어|문장|표현|명언|문제|퀴즈|질문|방법|하는 법|어떻게|왜 |무엇|뭐가|뭔지/;
const FRESH = /뉴스|소식|날씨|환율|시세|주가|공고|채용|동향|트렌드|최신|오늘의/;
const TELL = /(?:라고|다고|자고)\s*(?:좀\s*)?(?:알려|말해|얘기해|일러|깨워)|리마인드|리마인더|알람|알림\s*(?:줘|주|해|맞춰|부탁|설정|보내)|깨워|(?:잊지|까먹지|놓치지|빼먹지)\s*(?:않|말|마)|[가-힣]기\s*(?:좀\s*)?(?:알려|말해)|[가-힣](?:거|것|일|시간|때)\s*(?:좀\s*)?(?:알려|말해)/;

export function intent(text) {
  if (TELL.test(text)) return 'tell';
  return /(?:알려|말해)\s*(?:줘|주|달)/.test(text) && !NEWS.test(text) && text.length < 40 ? 'tell' : 'work';
}
// "서류 내라고 알려 줘" is kept as "서류 내기": the words must still make sense when they come back.
const VERB = /(?:[하내켜끄쓰]|(?:^|\s)(?:가|보|사|오|치|주|타|챙기|마시|나가|들르|넘기|올리|맡기|옮기|지우|가져가|가져오|일어나|돌리|버리|자|찾|만나))$/;
function reminder(text) {
  let t = text.replace(/(?:절대\s*)?(?:잊지|까먹지|놓치지|빼먹지)\s*(?:않게|않도록|말고|말라고|마)\s*/g, ' ')
    .replace(/\s*(?:좀\s*)?(?:알려|말해|얘기해|일러|깨워|리마인드|리마인더|알람|알림)\s*(?:좀\s*)?(?:해|맞춰|설정해|보내|울려)?\s*(?:줘요?|주세요|주라|달라|줄래요?|부탁해요?|해|요)?[\s.!?~]*$/, '').trim();
  const said = /^(.*?)(으라고|이라고|라고|다고|자고)$/s.exec(t);
  if (said) t = said[2] === '으라고' ? said[1] + '기' : said[2] === '라고' && VERB.test(said[1]) ? said[1] + '기' : said[2] === '다고' || said[2] === '자고' ? t.slice(0, -1) : said[1];
  return t.trim();
}
const tidy = t => t.replace(/\s+/g, ' ').replace(/^[\s,.·]+|[\s,·]+$/g, '').replace(/^(?:에|에는|쯤|마다)\s+/, '').trim();

// {kind, text, repeat, days, date, hhmm, guess, offer}, or null when the words name no time.
// guess: a part was not said, so the card says what was assumed. offer: these words really ask for a time.
export function readWhen(input, now = Date.now()) {
  const said = String(input || '').slice(0, 2000), kind = intent(said), today = dayOf(now);
  let rest = said, date = '', hhmm = '', repeat = '', days = [], guess = false, part = '', exact = 0, clock = false, before = 0, shift = 0;
  const take = (pattern, use) => {                                            // use(match) false: these words are something else
    const m = new RegExp(pattern).exec(rest);
    if (!m || use(m) === false) return false;
    rest = rest.slice(0, m.index) + ' ' + rest.slice(m.index + m[0].length); return true;
  };

  take(`(\\d{1,3}|${NUM}|반)\\s*(분|시간)(\\s*반)?\\s*(?:(\\d{1,2})\\s*분)?\\s*전에(?![가-힣])`, m => { before = (m[2] === '분' ? count(m[1]) : (m[1] === '반' ? .5 : count(m[1])) * 60) + (m[3] ? 30 : 0) + Number(m[4] || 0); });
  take(`${START}(${NUM}|반)\\s*(분|시간)(\\s*반)?(?:\\s*(\\d{1,2})\\s*분)?${LATER}`, m => { exact = (m[2] === '분' ? count(m[1]) : (m[1] === '반' ? .5 : count(m[1])) * 60) + (m[3] ? 30 : 0) + Number(m[4] || 0); return exact > 0; });
  if (!exact) take(`${START}(하루|이틀|사흘|나흘|열흘|일주일|보름|(?:(\\d{1,3})\\s*일)|(?:(${NUM})\\s*주일?))${LATER}`, m => {
    date = dayOf(now, m[2] ? Number(m[2]) : m[3] ? count(m[3]) * 7 : { 하루: 1, 이틀: 2, 사흘: 3, 나흘: 4, 열흘: 10, 일주일: 7, 보름: 15 }[m[1]]); });

  const named = t => [...new Set([...t.replace(/요일/g, '')].filter(c => WEEK.includes(c)).map(c => WEEK.indexOf(c)))].sort();
  if (!exact && !date) {
    take(`${START}매주\\s*((?:[${WEEK}](?:요일)?[\\s,·]*(?:과|와|하고|이랑|랑)?\\s*)+)(?![가-힣])(?:에는|에|마다)?`, m => { repeat = 'weekly'; days = named(m[1]); })
      || take(`${START}매주\\s*((?:[${WEEK}]요일[\\s,·]*(?:과|와|하고|이랑|랑)?\\s*)+)(?:에는|에|마다)?`, m => { repeat = 'weekly'; days = named(m[1]); })
      || take(`${START}((?:[${WEEK}](?:요일)?[\\s,·]*)+)마다`, m => { repeat = 'weekly'; days = named(m[1]); })
      || take(`${START}((?:[${WEEK}]요일[\\s,·]*(?:과|와|하고|이랑|랑)?\\s*)+)(?=.{0,14}시(?:\\s*반)?\\s*마다)`, m => { repeat = 'weekly'; days = named(m[1]); })
      || take(`${START}(?:매주\\s*)?평일(?:마다|에는|에)?(?![가-힣])`, () => { repeat = 'weekly'; days = [0, 1, 2, 3, 4]; })
      || take(`${START}(?:매주\\s*주말(?:마다|에는|에)?|주말마다)(?![가-힣])`, () => { repeat = 'weekly'; days = [5, 6]; })
      || take(`${START}(?:매달|매월)\\s*(?:(\\d{1,2})\\s*일|말일|마지막\\s*날)(?:에는|에|마다)?`, m => { if (m[1] && !(m[1] >= 1 && m[1] <= 31)) return false; repeat = 'monthly'; days = [m[1] ? Number(m[1]) : 31]; })
      || take(`${START}(?:매일매일|매일|날마다)(?![가-힣])`, () => { repeat = 'daily'; })
      || take(`${START}(${PART})마다`, m => { repeat = 'daily'; part = m[1]; })
      || (/시(?:\s*반)?\s*마다/.test(rest) && (repeat = 'daily'))
      || take(`${START}매주(?![가-힣])`, () => { repeat = 'weekly'; days = [weekday(today)]; guess = true; });
  }
  if (!exact && !date && !repeat) {
    const ahead = (month, day) => { const year = +today.slice(0, 4), d = `${year}-${two(month)}-${two(day)}`; return d < today ? `${year + 1}-${two(month)}-${two(day)}` : d; };
    const set = d => real(d) ? (date = d, true) : false;
    const next = `(?=\\s*(?:${PART})?\\s*(?:${NUM})\\s*시(?!간)(?!\\s*(?:까지|부터)))`;        // "내일까지 내라고 오늘 밤 9시에": the day beside the hour
    take(`${START}(오늘|내일모레|내일|모레|글피)${next}`, m => set(dayOf(now, { 오늘: 0, 내일: 1, 내일모레: 2, 모레: 2, 글피: 3 }[m[1]])))
      || take(`${START}(\\d{4})[-.](\\d{1,2})[-.](\\d{1,2})(?:에는|에)?(?!\\d)`, m => set(`${m[1]}-${two(m[2])}-${two(m[3])}`))
      || take(`${START}(?:(\\d{4})년\\s*)?(\\d{1,2})월\\s*(\\d{1,2})일(?!\\s*(?:까지|부터))(?:에는|에)?`, m => set(m[1] ? `${m[1]}-${two(m[2])}-${two(m[3])}` : ahead(m[2], m[3])))
      || take(`${START}(\\d{1,2})/(\\d{1,2})(?![\\d/])(?!\\s*(?:까지|부터))(?:에는|에)?`, m => set(ahead(m[1], m[2])))
      || take(`${START}(다다음|다음|이번)\\s*주\\s*(?:([${WEEK}])요일|주말)(?!\\s*(?:까지|부터))(?:에는|에)?`, m => set(plus(today, ({ 이번: 0, 다음: 7, 다다음: 14 })[m[1]] - weekday(today) + (m[2] ? WEEK.indexOf(m[2]) : 5))))
      || take(`${START}(오늘|내일모레|내일|모레|글피)(?!\\s*(?:까지|부터))(?:은|에는|에)?(?![가-힣])`, m => set(dayOf(now, { 오늘: 0, 내일: 1, 내일모레: 2, 모레: 2, 글피: 3 }[m[1]])))
      || take(`${START}([${WEEK}])요일(?!\\s*(?:까지|부터))(?:에는|에)?`, m => { const n = (WEEK.indexOf(m[1]) - weekday(today) + 7) % 7; date = plus(today, n); shift = n ? 0 : 7; })
      || (kind === 'tell' && take(`${START}(?:주말에|이번\\s*주말에?)`, () => { date = plus(today, Math.max(0, 5 - weekday(today))); guess = true; }))
      || (kind === 'tell' && take(`${START}(?<!월\\s*)(\\d{1,2})일(?:에는|에)(?![가-힣])`, m => { let d = `${today.slice(0, 8)}${two(m[1])}`; if (!real(d) || d < today) { const next = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7), 1)).toISOString(); d = `${next.slice(0, 8)}${two(m[1])}`; } return set(d); }));
  }
  if (!exact) {
    const seen = rest, late = '(?!\\s*(?:까지|부터|~|-))';
    const set = (p, h, m, spoken = true) => {
      if (h > 24 || m > 59) return false;
      if (h === 24 || (h === 12 && p === '밤')) { h = 0; shift = shift || 1; }
      else if (['오후', '저녁', '밤', '낮', '한낮', '점심'].includes(p)) { if (p === '밤' && h < 6) shift = shift || 1; else if (h < 12) h += 12; }
      else if (p) { if (h === 12) h = 0; }
      else if (spoken && h < 12 && h > 0) { guess = true; if (h < 7) h += 12; }
      hhmm = `${two(h)}:${two(m)}`; clock = true; return true;
    };
    take(`${START}(?:(${PART})\\s*)?(\\d{1,2}):(\\d{2})(?!\\d)${late}${AFTER}`, m => set(m[1], +m[2], +m[3], Boolean(m[1])))
      || take(`${START}(?:(${PART})\\s*)?(${NUM})\\s*시(?!간|작|험|스|장|청|절|대|도|행|즌|선|점)\\s*(반|(?:(\\d{1,2})\\s*분))?${late}${AFTER}`, m => set(m[1], count(m[2]), m[3] === '반' ? 30 : Number(m[4] || 0)))
      || take(`${START}정오${late}${AFTER}`, () => { hhmm = '12:00'; clock = true; })
      || take(`${START}자정${late}${AFTER}`, () => { hhmm = '00:00'; shift = shift || 1; clock = true; })
      || ((repeat || date) && take(`${START}(${PART})(?:에는|에|쯤|마다)?(?![가-힣])`, m => { part = m[1]; }));
    if (before && clock) rest = seen;                                         // "3시 회의 30분 전": the meeting keeps its hour
  }
  if (!hhmm && !exact) { if (!date && !repeat) return null; hhmm = PARTS[part] || '09:00'; guess = true; }

  if (exact) { const at = Math.ceil((now + exact * 6e4) / 6e4) * 6e4; date = dayOf(at); hhmm = clockOf(at); }
  else if (!repeat) {
    const told = Boolean(date); date ||= today;
    if (shift === 7) { if (moment(date, hhmm) <= now) date = plus(date, 7); }   // "월요일", said on a Monday
    else if (shift) date = plus(date, shift);
    if (moment(date, hhmm) - before * 6e4 <= now && guess && clock && +hhmm.slice(0, 2) < 12 && moment(date, `${two(+hhmm.slice(0, 2) + 12)}:${hhmm.slice(3)}`) - before * 6e4 > now) hhmm = `${two(+hhmm.slice(0, 2) + 12)}:${hhmm.slice(3)}`;
    else if (moment(date, hhmm) - before * 6e4 <= now && !told) { date = plus(date, 1); guess = true; }
    if (before) { const at = moment(date, hhmm) - before * 6e4; date = dayOf(at); hhmm = clockOf(at); }
  } else if (before) { const at = moment(today, hhmm) - before * 6e4; hhmm = clockOf(at); if (dayOf(at) !== today && repeat === 'weekly') days = days.map(d => (d + 6) % 7).sort(); }

  const words = tidy(rest), text = kind === 'tell' ? tidy(reminder(words)) || (/깨워/.test(said) ? '일어날 시간이에요' : '알려 달라고 하신 시간이에요') : words;
  const offer = Boolean(exact || kind === 'tell' || (clock && (date !== today || repeat || /시\s*(?:반|\d+\s*분)?\s*(?:에|쯤|정각)|\d:\d{2}\s*에/.test(said))) || (repeat && (part || (NEWS.test(said) && !/^[가-힣]{1,4}[는은]\s/.test(words)))));
  return { kind, text, repeat, days: repeat === 'daily' ? [] : days, date: repeat ? '' : date, hhmm, guess, offer };
}

// ---- a plan in words -------------------------------------------------------------------------------------------------
export function nextAt(plan, now = Date.now()) {
  if (!plan.repeat) return moment(plan.date, plan.hhmm);
  for (let n = 0, day = dayOf(now); n < 63; n++, day = plus(day, 1)) {
    const end = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0)).getUTCDate();
    const fits = plan.repeat === 'daily' || (plan.repeat === 'weekly' ? plan.days.includes(weekday(day)) : +day.slice(8) === Math.min(plan.days[0], end));
    if (fits && moment(day, plan.hhmm) > now) return moment(day, plan.hhmm);
  }
  return NaN;
}
export function clockText(hhmm) { const h = +hhmm.slice(0, 2), m = hhmm.slice(3); return !h ? `0시${m === '00' ? '' : ` ${+m}분`}` : `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${m === '00' ? '' : ` ${+m}분`}`; }
export function dayWords(day, now = Date.now()) {
  const n = Math.round((Date.parse(day) - Date.parse(dayOf(now))) / DAY), year = day.slice(0, 4) === dayOf(now).slice(0, 4) ? '' : day.slice(0, 4) + '년 ';
  return `${{ '-1': '어제 ', 0: '오늘 ', 1: '내일 ', 2: '모레 ' }[n] || ''}${year}${+day.slice(5, 7)}월 ${+day.slice(8)}일(${WEEK[weekday(day)]})`;
}
export const momentWords = (at, now = Date.now()) => `${dayWords(dayOf(at), now)} ${clockText(clockOf(at))}`;
export function planWords(plan, now = Date.now()) {
  const at = clockText(plan.hhmm), days = (plan.days || []).join('');
  if (plan.repeat === 'daily') return `매일 ${at}`;
  if (plan.repeat === 'weekly') return `${days === '01234' ? '평일' : days === '56' ? '주말마다' : '매주 ' + plan.days.map(d => WEEK[d]).join(', ') + '요일'} ${at}`;
  if (plan.repeat === 'monthly') return `매달 ${plan.days[0] === 31 ? '마지막 날' : plan.days[0] + '일'} ${at}`;
  return `${dayWords(plan.date, now)} ${at}`;
}
export function wrong(plan, now = Date.now()) {
  if (!plan.text.trim()) return plan.kind === 'tell' ? '무엇을 알려 드릴지 적어 주세요.' : '무엇을 할지 적어 주세요.';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(plan.hhmm)) return '시각을 골라 주세요.';
  if (plan.repeat === 'weekly' && !plan.days.length) return '요일을 골라 주세요.';
  if (plan.repeat) return '';
  if (!real(plan.date)) return '날짜를 골라 주세요.';
  const at = moment(plan.date, plan.hhmm);
  return at <= now ? '이미 지난 시각이에요. 시간을 바꿔 주세요.' : at > now + 366 * DAY ? '1년 안의 날짜로 골라 주세요.' : '';
}
// The number begins with the time, so that the PC takes what this device sent in order and never twice.
export const laterRequest = (act, more, now = Date.now(), random = crypto.randomUUID().slice(0, 8)) => ({ v: 1, id: `later-${String(now).padStart(13, '0')}-${random}`, act, ...more });
export const planRequest = (plan, how, now, random) => laterRequest('add', { kind: plan.kind, text: plan.text.trim(), repeat: plan.repeat, days: plan.repeat === 'daily' || !plan.repeat ? [] : plan.days, date: plan.repeat ? '' : plan.date, hhmm: plan.hhmm,
  mode: plan.kind === 'work' ? how.mode : '', web: plan.kind === 'work' && Boolean(how.web) }, now, random);

// ---- drawing: text and elements only, never HTML -----------------------------------------------------------------------
const node = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== '')); return e; };
const press = (label, run, attrs = {}) => { const b = node('button', { type: 'button', ...attrs }, label); b.onclick = run; return b; };

// The card under the request box. ctx: how() -> {mode, web, files, bad}, send(request) -> Promise, sent(plan), here: 'phone' | 'pc'.
export function laterCard(host, ctx) {
  const me = { text: '', plan: null, open: false, busy: false, error: '', done: '', drawn: '' };
  host.classList.add('later');
  const set = change => { me.plan = { ...me.plan, ...change, guess: false }; me.error = ''; draw(); };
  async function go() {
    const how = ctx.how(), request = me.request && me.request.mark === JSON.stringify([me.plan, how]) ? me.request : null;
    // The same plan keeps its number until it has arrived, so that a second press cannot keep it twice.
    me.request = request || Object.assign(planRequest(me.plan, { ...how, web: how.web || FRESH.test(me.plan.text) }), { mark: JSON.stringify([me.plan, how]) });
    me.busy = true; me.error = ''; draw();
    try { const { mark, ...body } = me.request; await ctx.send(body); me.request = null; const plan = me.plan; Object.assign(me, { busy: false, plan: null, open: false, asked: false, done: `${planWords(plan)}에 ${plan.kind === 'tell' ? '알려 드릴게요' : '시작할게요'}.` }); ctx.sent?.(plan); }
    catch (e) { me.busy = false; me.error = e.message || '예약하지 못했어요. 다시 눌러 주세요.'; }
    draw();
  }
  function draw() {
    const p = me.plan, held = host.contains(document.activeElement) ? document.activeElement.dataset.k : '';
    if (!p) { host.replaceChildren(...(me.done ? [node('p', { class: 'later-done', role: 'status' }, me.done, ctx.here === 'phone' ? node('small', {}, ctx.note?.() || '') : '')] : [])); host.hidden = !me.done; return; }
    const how = ctx.how(), fresh = p.kind === 'work' && (how.web || FRESH.test(p.text));
    const bad = wrong(p) || (p.kind === 'work' ? how.bad || (how.files ? '붙인 파일은 예약에 함께 담지 못해요. 파일을 빼고 눌러 주세요.' : '') : '');
    const kinds = node('div', { class: 'later-chips', role: 'group', 'aria-label': '그때 할 일' });
    for (const [k, t] of [['tell', '그때 알려 주기'], ['work', '그때 일하기']]) kinds.append(press(t, () => set({ kind: k }), { 'data-k': k, 'aria-pressed': String(p.kind === k) }));
    const field = node('input', { type: 'text', 'data-k': 'text', maxlength: 2000, 'aria-label': p.kind === 'tell' ? '알려 드릴 말' : '그때 할 일' }); field.value = p.text;
    field.oninput = () => { me.plan = { ...me.plan, text: field.value }; say(); };
    const bar = node('div', { class: 'later-when' }, node('div', {}, node('small', {}, p.guess ? '이렇게 이해했어요' : '예약할 시간'), node('b', {}, planWords(p))),
      press(me.open ? '닫기' : '바꾸기', () => { me.open = !me.open; draw(); }, { class: 'quiet btn-line', 'data-k': 'open', 'aria-expanded': String(me.open) }));
    const parts = [bar];
    if (me.open) {
      const grid = node('div', { class: 'later-set' }), often = node('select', { 'data-k': 'often' });
      for (const [v, t] of [['', '한 번만'], ['daily', '매일'], ['weekdays', '평일'], ['weekly', '매주'], ['monthly', '매달']]) often.append(new Option(t, v));
      often.value = p.repeat === 'weekly' && p.days.join('') === '01234' && !me.pick ? 'weekdays' : p.repeat;
      const base = p.date || dayOf(Date.now());
      often.onchange = () => { me.pick = often.value === 'weekly'; set({ repeat: often.value === 'weekdays' ? 'weekly' : often.value, days: often.value === 'weekdays' ? [0, 1, 2, 3, 4] : often.value === 'weekly' ? [weekday(base)] : often.value === 'monthly' ? [+base.slice(8)] : [], date: often.value ? '' : base }); };
      grid.append(node('label', {}, '얼마나 자주', often));
      if (!p.repeat) { const d = node('input', { type: 'date', 'data-k': 'date', min: dayOf(Date.now()) }); d.value = p.date; d.onchange = () => set({ date: d.value }); grid.append(node('label', {}, '날짜', d)); }
      if (p.repeat === 'monthly') { const d = node('select', { 'data-k': 'mday' }); for (let n = 1; n <= 31; n++) d.append(new Option(n === 31 ? '마지막 날' : n + '일', n)); d.value = p.days[0]; d.onchange = () => set({ days: [+d.value] }); grid.append(node('label', {}, '날짜', d)); }
      const t = node('input', { type: 'time', 'data-k': 'time' }); t.value = p.hhmm; t.onchange = () => set({ hhmm: t.value }); grid.append(node('label', {}, '시각', t));
      parts.push(grid);
      if (p.repeat === 'weekly') {
        const row = node('div', { class: 'later-chips later-days', role: 'group', 'aria-label': '요일' });
        [...WEEK].forEach((w, n) => row.append(press(w, () => set({ days: p.days.includes(n) ? p.days.filter(d => d !== n) : [...p.days, n].sort() }), { 'data-k': 'w' + n, 'aria-label': w + '요일', 'aria-pressed': String(p.days.includes(n)) })));
        parts.push(row);
      }
    }
    const note = node('p', { class: 'later-note', role: 'status' }), save = press(me.busy ? '예약하는 중…' : '이 시간에 예약하기', go, { class: 'btn later-save', 'data-k': 'save' });
    const say = () => { const no = bad && me.plan.text === p.text ? bad : wrong(me.plan) || (me.plan.kind === 'work' ? how.bad || '' : ''); save.disabled = Boolean(no || me.busy); note.textContent = me.error || no || (p.kind === 'tell' ? '' : `그때 AI 사용 한도를 써요.${fresh ? ' 웹 검색도 해요.' : ''}`); note.dataset.bad = me.error || no ? '1' : ''; };
    say();
    parts.push(kinds, field, note, node('p', { class: 'buttons later-acts' }, save, press('예약 안 함', () => { Object.assign(me, { plan: null, open: false, asked: false, skip: me.text }); draw(); }, { class: 'quiet act', 'data-k': 'skip' })));
    host.hidden = false; host.replaceChildren(...parts);
    if (held) host.querySelector(`[data-k="${held}"]:not(:disabled)`)?.focus({ preventScroll: true });
  }
  host.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); });      // the request form around it must not go off
  return {
    // Called as the person writes. `asked`: they pressed 시간 정하기, so a card comes even without a time in the words.
    read(text, asked = false) {
      if (me.busy || (!asked && text === me.text)) return;
      me.text = text; me.error = ''; if (!text.trim() && !asked) { if (me.plan) { me.plan = null; me.asked = false; draw(); } return; }
      const found = me.skip === text && !asked ? null : readWhen(text);
      if (asked) { me.asked = true; me.open = true; me.done = ''; }
      if (found && (found.offer || me.asked)) { me.done = ''; if (me.asked || !me.plan) me.pick = false; me.plan = found; }
      else if (me.asked) { const at = Math.ceil((Date.now() + 36e5) / 36e5) * 36e5; me.plan = { kind: text.trim() ? intent(text) : 'tell', text: text.trim().slice(0, 2000), repeat: '', days: [], date: dayOf(at), hhmm: clockOf(at), guess: false }; }
      else if (me.plan) me.plan = null; else return;
      draw();
    },
    again() { if (me.plan) draw(); },                                           // the way of working was changed beside it
  };
}

// What came due and what is planned. view: later.py's view(). act(request) -> Promise. going: ids that a press is on its way for; added: plans the PC has not named yet.
export function drawLater(host, view, { act, open, going = [], added = [] }) {
  const rings = Array.isArray(view?.rings) ? view.rings : [], items = Array.isArray(view?.items) ? view.items : [], now = Date.now();
  const key = JSON.stringify([rings, items, going, added, dayOf(now)]);
  host.classList.add('later-list'); host.hidden = !rings.length && !items.length;
  if (host.dataset.drawn === key) return; host.dataset.drawn = key;
  const note = node('p', { class: 'later-note', role: 'status' });
  const button = (label, request, attrs = {}) => press(label, async e => { const row = e.target.closest('li'); for (const b of row.querySelectorAll('button')) b.disabled = true; try { await act(request()); } catch (err) { note.textContent = err.message; note.dataset.bad = '1'; for (const b of row.querySelectorAll('button')) b.disabled = false; } }, attrs);
  const parts = [];
  if (rings.length) parts.push(node('ul', { class: 'later-rings', 'aria-label': '알려 드릴 것' }, rings.map(r => { const on = going.includes(String(r.id)); return node('li', {}, node('div', {}, node('b', {}, r.text), node('small', {}, momentWords(Date.parse(r.due), now) + (r.late ? ', PC가 꺼져 있어 늦었어요' : ''))),
    on ? node('small', {}, 'PC에 전하는 중') : node('p', { class: 'buttons' }, button('확인했어요', () => laterRequest('seen', { ring: r.id }), { class: 'btn' }), button('10분 뒤 다시', () => laterRequest('again', { ring: r.id, minutes: 10 }), { class: 'quiet btn-line' }))); })));
  if (items.length) parts.push(node('h3', {}, '예약해 둔 일'), node('ul', { class: 'later-items' }, items.map(x => { const on = going.includes(x.id); return node('li', {}, node('div', {}, node('b', {}, x.text), node('small', {}, `${planWords(x, now)}, ${x.kind === 'tell' ? '알려 주기' : '일하기'}`),
    x.job && open ? node('a', { href: open(x.job) }, '지난번 결과 보기') : ''), added.includes(x.id) ? node('small', {}, 'PC에 전하는 중') : on ? node('small', {}, '그만두는 중') : button('그만두기', () => laterRequest('off', { item: x.id }), { class: 'quiet act', 'aria-label': x.text + ' 그만두기' })); })));
  parts.push(note); host.replaceChildren(...parts);
}
