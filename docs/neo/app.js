import { hub, newRequest, pcStatus, homeFocus, requestList, dday, doing, dbTime, jobStatus } from './core.js';
import { $, node, item, fill, article } from './dom.js';
import { drawNews, drawPrep, drawSkills, drawCareer } from './desk.js';
import {briefing, today} from './career.js';
import { drawNotes, sendNotes, forgetNotes, unsentNotes } from './notes.js';
import { drawHaewon } from './haewon.js';
import { drawSearch, drawDoc, giveSearch } from './search.js';
import { drawRoom, leavePrep } from './practice.js';
import { presence } from './look.js';

const LOOK = 20000;
let gate = null, state = null, looked = false, waiting = [], timer = 0, round = 0, session = 0, draft = null, burst = 0;

// ---- the key: sealed with a key that only this browser holds and that cannot be read out ----------------------
const KEY = 'neo.phone.key', SENT = 'neo.phone.sent';
function store(work) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('neo-phone', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('keys');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('keys', 'readwrite'), ask = work(tx.objectStore('keys'));
      tx.oncomplete = () => { open.result.close(); resolve(ask.result); };
      tx.onerror = () => reject(tx.error);
    };
  });
}
const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
const text64 = buffer => btoa(String.fromCharCode(...new Uint8Array(buffer)));
async function saveKey(value) {
  const seal = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const box = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, seal, new TextEncoder().encode(value));
  await store(keys => keys.put(seal, 'seal'));
  localStorage.setItem(KEY, text64(iv) + '.' + text64(box));
}
async function loadKey() {
  try {
    const [iv, box] = (localStorage.getItem(KEY) || '').split('.');
    if (!box) return '';
    const seal = await store(keys => keys.get('seal'));
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(iv) }, seal, bytes(box)));
  } catch { return ''; }
}
async function forgetKey() {
  forgetNotes(); localStorage.removeItem(KEY); localStorage.removeItem(SENT);
  try { await store(keys => keys.clear()); } catch { /* nothing kept */ }
  await leavePrep();
}
const sent = () => { try { return JSON.parse(localStorage.getItem(SENT)) || []; } catch { return []; } };

// ---- NEO itself: the look, one line on what it is doing, and the models at work ---------------------------------
const presenceButton = $('#presence-toggle');
function setPresence(expanded) {
  $('#stage').dataset.presence = expanded ? 'expanded' : 'compact';
  presenceButton.setAttribute('aria-expanded', String(expanded));
  presenceButton.setAttribute('aria-label', expanded ? '네오 작게 보기' : '네오 크게 보기');
}
try { setPresence(localStorage.getItem('neo.phone.presence') !== 'compact'); } catch { setPresence(true); }
presenceButton.onclick = () => {
  const expanded = presenceButton.getAttribute('aria-expanded') !== 'true';
  setPresence(expanded);
  try { localStorage.setItem('neo.phone.presence', expanded ? 'expanded' : 'compact'); } catch {}
};
const neo = presence($('#neo'));
document.documentElement.toggleAttribute('data-still', !neo);
const WORDS = { idle: '대기 중', thinking: '확인하는 중', working: '처리하는 중', done: '보냈어요', offline: 'PC 꺼짐' };
function drawNeo() {
  const d = doing(state, waiting), phase = Date.now() < burst ? 'done' : d.phase;
  $('#stage').dataset.phase = document.body.dataset.phase = phase;
  $('#doing').textContent = WORDS[phase]; $('#doing-line').textContent = phase === 'done' ? '네오에게 요청을 남겼어요' : d.line;
  document.querySelectorAll('.seat').forEach((el, i) => el.classList.toggle('on', d.lit.includes(i)));
  neo?.show(phase, d.lit);
}

const jobItem = j => item(j.task + (j.number > 1 ? ` (${j.number}번째 버전)` : ''), `${jobStatus(j)} · ${dbTime(j.created)}`, j.detail ? '#job/' + j.id : '');

function draw() {
  drawNeo();
  const pc = pcStatus(state);
  $('#pc').hidden = false; $('#pc').textContent = pc.text; $('#pc').dataset.on = pc.on ? '1' : '';
  const home = state?.home || {}, jobs = state?.jobs || [];
  // Only report counts from the actual synchronized snapshot. Offline PC counts are explicitly historical.
  const focus = homeFocus(state);
  for (const el of document.querySelectorAll('[data-from-pc], #phone-focus')) el.hidden = !state;
  $('#link-pc').hidden = Boolean(state) || !looked;                         // only after a real look found no PC records
  $('#focus-due').textContent = focus.due === null ? '—' : focus.due + '건';
  $('#focus-due-note').textContent = focus.due === null ? '일정 연결 전' : focus.online ? '30일 안' : 'PC가 켜졌을 때 기준';
  $('#focus-work').textContent = focus.active === null ? '—' : focus.active + '건';
  $('#focus-work-note').textContent = focus.active === null ? '업무 연결 전' : focus.online ? '진행하거나 기다리는 중' : 'PC가 켜졌을 때 기준';
  const auto=$('#mode option[value=auto]'), ready=state?.capabilities?.auto_route===true;auto.disabled=!ready;auto.textContent=ready?'자동 (요청에 맞춰 선택)':'자동 (PC 업데이트 후 사용)';if(!ready&&$('#mode').value==='auto')$('#mode').value='debate';
  fill('#due', (home.upcoming || []).map(a => item(`${a.name} ${a.role || ''}`.trim(), `${dday(a.due, home.today)} · ${a.due} · ${a.stage}`)), '30일 안에 마감이 없어요.');
  fill('#events', (home.events || []).map(e => item(e.title, [e.day, e.time].filter(Boolean).join(' '))), '연결한 일정이 없어요.');
  fill('#recent', jobs.slice(0, 5).map(jobItem), 'PC의 네오를 켜면 기록이 여기에 보여요.');
  $('#practice').textContent = state ? `최근 7일 연습 ${home.week || 0}개 · 복습할 문제 ${home.due || 0}개` : '';
  fill('#jobs', jobs.map(jobItem), '아직 업무 기록이 없어요.');
  fill('#asked', requestList(state, waiting, sent()).slice(0, 20).map(r => item(r.title, r.text, r.job ? '#job/' + r.job : '')), '아직 보낸 요청이 없어요.');
  drawNotes(state, waiting); showHaewon(); drawHomeCareer(); drawDesk(false);
}

// ---- 소식, 준비 and the skills: one slower file, read when one of those screens opens ----------------------------
let desk = null, deskAt = 0, deskMark = '';
let careerRaw=null, careerAt=0;
function drawHomeCareer(){
  const feed = briefing(careerRaw);
  $('#focus-career').textContent = feed ? feed.rows.filter(p=>p.verification==='confirmed').length+'건' : '—';
  $('#focus-career-note').textContent = feed ? '연봉 확인 필요 '+feed.rows.filter(p=>p.verification==='salary_unknown').length+'건 더' : '새 브리핑을 기다려요';
  drawCareer('#career-home-list','#career-home-status',feed,desk?.prep?.posts,state?.home?.today||today(),3);
}
async function lookCareer(){
  if(!gate||!['home','prep'].includes(view())||Date.now()-careerAt<300000)return;
  careerAt=Date.now();const current=gate;
  try{const feed=await current.career();if(gate!==current)return;careerRaw=feed;}
  catch(e){if(gate!==current)return;if(lostConnection(e)){setup(e.message);return;}if([403,404].includes(e.status))careerRaw=null;}
  drawHomeCareer();drawDesk(false);
}
// 해원's box: read on the home screen, at most once a minute. A PC that is off changes nothing here.
let handed = [], handedAt = 0;
const showHaewon = () => drawHaewon(handed, state, waiting, sent(), runHanded);
async function lookHaewon() {
  if (!gate || view() !== 'home' || Date.now() - handedAt < 60000) return;
  handedAt = Date.now(); const current = gate;
  try {
    const next = await current.handed(new Map(handed.map(x => [x.id, x])));
    if (gate !== current) return;
    handed = next;
  } catch (e) {
    if (gate !== current) return;
    if (lostConnection(e)) { setup(e.message); return; }
  }
  showHaewon();
}
// The entry's own number goes with it, so 실행 on the PC as well still gives one job. What was read here is what runs.
async function runHanded(x) {
  const current = gate, auto = state?.capabilities?.auto_route === true;
  if (!current) return '연결이 끊겼어요.';
  try {
    await current.send(newRequest(x.text, x.mode === 'auto' && !auto ? 'debate' : x.mode, x.web, x.id));
    if (gate !== current) return '';
    localStorage.setItem(SENT, JSON.stringify([{ id: x.id, title: x.title.slice(0, 80) }, ...sent().filter(s => s.id !== x.id)].slice(0, 20)));
    burst = Date.now() + 5000; showHaewon(); look();
    return '';
  } catch (e) {
    if (gate !== current) return '';
    if (lostConnection(e)) { setup(e.message); return ''; }
    return e.message;
  }
}
const view = () => { const name = (location.hash.slice(1) || 'home').split('/')[0]; return name === 'apply' ? 'prep' : name; };
function drawDesk(always = true) {
  const mark = JSON.stringify([view(), desk, briefing(careerRaw), state?.applications, state?.home]);
  if (!always && mark === deskMark) return;                                 // a look that found nothing new leaves the screen alone
  deskMark = mark;
  if (view() === 'news') drawNews(desk, state);
  if (view() === 'prep') drawPrep(desk, state, briefing(careerRaw));
  if (view() === 'ask') drawSkills(desk, useSkill);
}
async function lookDesk() {
  if (!gate || !['news', 'prep', 'ask'].includes(view()) || Date.now() - deskAt < 60000) return;
  deskAt = Date.now(); const current = gate;
  try {
    const next = await current.desk();
    if (gate !== current) return;
    desk = next;
  } catch (e) {
    if (gate !== current) return;
    deskAt = 0;
    if (lostConnection(e)) { setup(e.message); return; }
  }
  drawHomeCareer();drawDesk(false);
}
function useSkill(skill) {
  const mode = $('#mode');
  $('#task').value = skill.task; $('#web').checked = skill.web;
  mode.value = [...mode.options].some(o => o.value === skill.mode) ? skill.mode : 'debate';
  $('#ask-note').textContent = ''; $('#task').focus();
}

// The search index is a bigger file: read when the search opens, then at most every five minutes.
let index = null, indexAt = 0;
async function lookIndex() {
  if (!gate || !['search', 'doc'].includes(view()) || Date.now() - indexAt < 300000) return;
  indexAt = Date.now(); const current = gate;
  let problem = '';
  try {
    const next = await current.search();
    if (gate !== current) return;
    index = next;
  } catch (e) {
    if (gate !== current) return;
    if (lostConnection(e)) { setup(e.message); return; }
    indexAt = 0; problem = e.message;
  }
  giveSearch(index, state, problem);
  if (view() === 'search') drawSearch(); else if (view() === 'doc') drawDoc(location.hash.split('/')[1]);
}

async function drawJob(id) {
  const listed = (state?.jobs || []).find(j => String(j.id) === id);
  $('#job-title').textContent = listed?.task || '업무'; $('#job-meta').textContent = listed ? `${jobStatus(listed)} · ${dbTime(listed.created)}${listed.route_reason? " · 자동 선택: "+listed.route_reason:""}` : '';
  $('#job-task').textContent = ''; $('#job-copy').hidden = true;
  $('#job-result').replaceChildren(node('p', '불러오는 중…', { class: 'muted' }));
  let job; const current = gate;
  if (!current) return;
  try { job = await current.job(id); } catch (e) {
    if (gate !== current) return;
    if (lostConnection(e)) { setup(e.message); return; }
    if (location.hash === '#job/' + id) $('#job-result').replaceChildren(node('p', e.message, { class: 'note' }));
    return;
  }
  if (gate !== current || location.hash !== '#job/' + id) return;
  if (!job) { $('#job-result').replaceChildren(node('p', '폰에서는 최근 업무의 결과만 볼 수 있어요. 이 업무는 PC에서 열어 주세요.')); return; }
  $('#job-task').textContent = job.task;
  article('#job-result', job.result);
  if (!job.result) $('#job-result').replaceChildren(node('p', '아직 결과가 없어요.', { class: 'muted' }));
  if (job.cut) $('#job-result').append(node('p', '결과가 길어 앞부분만 보여요. 전체는 PC에서 볼 수 있어요.', { class: 'muted' }));
  $('#job-copy').hidden = !job.result;
  $('#job-copy').onclick = async () => { try { await navigator.clipboard.writeText(job.result); $('#job-copy').textContent = '복사했어요'; } catch { $('#job-copy').textContent = '복사하지 못했어요'; } };
}

// ---- moving around and looking again --------------------------------------------------------------------------
let searchAt = 0;                          // coming back from a find lands on the same place in the list
addEventListener('scroll', () => { if (gate && !$('#view-search').hidden && view() === 'search') searchAt = scrollY; }, { passive: true });
function show() {
  const id = location.hash.split('/')[1], name = ['home', 'jobs', 'job', 'ask', 'news', 'prep', 'notes', 'search', 'doc'].includes(view()) ? view() : 'home';
  for (const el of document.querySelectorAll('[id^=view-]')) el.hidden = el.id !== 'view-' + name;
  for (const a of document.querySelectorAll('#tabs a')) {
    if (a.hash === '#' + ({ job: 'jobs', notes: 'home' }[name] || name)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  $('#foot').hidden = name !== 'home';
  if (drawRoom(name === 'prep', gate.repo)) $('#view-prep').hidden = true;
  if (name === 'search') $('#find').setAttribute('aria-current', 'page'); else $('#find').removeAttribute('aria-current');
  scrollTo(0, name === 'search' ? searchAt : 0);
  if (name === 'job') drawJob(id);
  if (name === 'search' || name === 'doc') { giveSearch(index, state); if (name === 'search') { drawSearch(); scrollTo(0, searchAt); if (!$('#q').value) $('#q').focus(); } else drawDoc(id); lookIndex(); }
  drawHomeCareer();drawDesk(); lookDesk(); lookCareer(); lookHaewon();
  if (name === 'prep' && ['deadlines','career'].includes(id)) {
    const target = $('#prep-' + id);
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'start',behavior:'auto'});
  }
}
async function look() {
  clearTimeout(timer);
  const mine = ++round, current = gate;
  if (!current) return;
  try {
    const [next, files] = await Promise.all([current.state(), current.waiting()]);
    if (mine !== round || gate !== current) return;
    state = next; waiting = files; looked = true; $('#problem').hidden = true;
  } catch (e) {
    if (mine !== round || gate !== current) return;
    $('#problem').hidden = false; $('#problem').textContent = e.message;
    if (lostConnection(e)) { setup(e.message); return; }
  }
  draw(); lookDesk(); lookCareer(); lookHaewon(); lookIndex(); flushNotes();
  if (document.visibilityState === 'visible') timer = setTimeout(look, LOOK);
}
const lostConnection = e => [1, 401].includes(e.status);
function flushNotes() {
  const current = gate;
  if (current) sendNotes(current, () => { if (gate === current) look(); });
}
function setup(message = '') {
  // Invalidate in-flight reads, sends and note loops before any asynchronous key cleanup.
  clearTimeout(timer); round++; session++; gate = null;
  state = desk = index = careerRaw = null; looked = false; waiting = []; handed = []; deskAt = indexAt = careerAt = handedAt = 0;
  deskMark = ''; searchAt = 0; draft = null; burst = 0; giveSearch(null, null);
  $('#send').disabled = false;
  $('#job-copy').onclick = null; $('#job-copy').hidden = true;
  $('#job-task').textContent = ''; $('#job-result').replaceChildren();
  $('#app').hidden = $('#pc').hidden = $('#find').hidden = true; $('#key-note').textContent = message;
  alone();
}
// Without a key only 준비 works: its records are this browser's own.
function alone() {
  const prep = view() === 'prep';
  drawRoom(prep, null); $('#setup').hidden = prep; $('#tabs').hidden = !prep;
  if (prep) for (const a of document.querySelectorAll('#tabs a')) { if (a.hash === '#prep') a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
}
function enter(key) {
  const mine = ++session;
  gate = hub(key, undefined, () => mine === session);
  $('#setup').hidden = true; $('#app').hidden = $('#tabs').hidden = $('#find').hidden = false;
  draw(); show(); look();
}

$('#key-form').onsubmit = async e => {
  e.preventDefault();
  const value = $('#key').value.trim(), note = $('#key-note'), button = e.submitter || $('#key-form button');
  if (!/^github_pat_\w{20,240}$/.test(value)) { note.textContent = 'github_pat_ 로 시작하는 키를 넣어 주세요.'; return; }
  button.disabled = true; note.textContent = '';
  try { await hub(value).check(); await saveKey(value); $('#key').value = ''; enter(value); } catch (err) { note.textContent = err.message; }
  button.disabled = false;
};
$('#ask-form').onsubmit = async e => {
  e.preventDefault();
  const task = $('#task').value, note = $('#ask-note'); note.dataset.ok = '';
  if (!task.trim()) return;
  // The same words keep the same request number until they arrive, so trying again cannot start the work twice.
  const mode = $('#mode').value, web = $('#web').checked;
  if (!draft || JSON.stringify(draft) !== JSON.stringify(newRequest(task, mode, web, draft.id))) draft = newRequest(task, mode, web);
  $('#send').disabled = true; note.textContent = '보내는 중…';
  const current = gate, requested = draft;
  if (!current) { $('#send').disabled = false; return; }
  try {
    await current.send(requested);
    if (gate !== current) return;
    localStorage.setItem(SENT, JSON.stringify([{ id: requested.id, title: requested.task.split('\n')[0].slice(0, 80) }, ...sent()].slice(0, 20)));
    draft = null; $('#task').value = '';
    note.dataset.ok = '1'; note.textContent = pcStatus(state).on ? '보냈어요. PC가 곧 시작해요.' : '남겨 뒀어요. PC를 켜면 시작해요.';
    burst = Date.now() + 5000; drawNeo(); setTimeout(drawNeo, 5100);
    look();
  } catch (err) {
    if (gate !== current) return;
    if (lostConnection(err)) { setup(err.message); return; }
    note.textContent = err.message + ' 쓴 내용은 그대로 있어요.';
  }
  if (gate === current) $('#send').disabled = false;
};
$('#quick').onsubmit = e => {
  e.preventDefault();
  const text = $('#quick-task').value.trim();
  if (text) { $('#task').value = [$('#task').value.trim(), text].filter(Boolean).join('\n'); $('#quick-task').value = ''; }
  location.hash = '#ask'; setTimeout(() => $('#task').focus());
};
$('#forget').onclick = async () => {
  const left = unsentNotes();
  if (!confirm(left ? `아직 보내지 못한 메모 ${left}개가 이 폰에만 있어요. 연결을 끊으면 지워져요. 그래도 끊을까요?` : '이 폰에서 접속 키를 지울까요? 기록은 그대로 남아요.')) return;
  setup();
  $('#task').value = ''; $('#quick-task').value = ''; $('#q').value = ''; $('#ask-note').textContent = '';
  const button = $('#key-form button');
  button.disabled = true;
  try { await forgetKey(); }
  finally { button.disabled = false; }
};
document.addEventListener('neo:notes', () => { drawNotes(state, waiting); flushNotes(); });
addEventListener('hashchange', () => gate ? show() : alone());
document.addEventListener('visibilitychange', () => { if (gate && document.visibilityState === 'visible') look(); });
const key = await loadKey();
if (key) enter(key); else setup();
