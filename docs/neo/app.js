import { hub, newRequest, pcStatus, requestList, dday, blocks, doing, dbTime } from './core.js';
import { $, node, item, fill, rich } from './dom.js';
import { drawNews, drawPrep, drawSkills } from './desk.js';
import { presence } from './look.js';

const LOOK = 20000;
let gate = null, state = null, waiting = [], timer = 0, round = 0, draft = null, burst = 0;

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
  localStorage.removeItem(KEY); localStorage.removeItem(SENT);
  try { await store(keys => keys.clear()); } catch { /* nothing kept */ }
}
const sent = () => { try { return JSON.parse(localStorage.getItem(SENT)) || []; } catch { return []; } };

// ---- NEO itself: the look, one line on what it is doing, and the models at work ---------------------------------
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

const jobItem = j => item(j.task + (j.number > 1 ? ` (${j.number}번째 버전)` : ''), `${j.status} · ${dbTime(j.created)}`, j.detail ? '#job/' + j.id : '');

function draw() {
  drawNeo();
  const pc = pcStatus(state);
  $('#pc').hidden = false; $('#pc').textContent = pc.text; $('#pc').dataset.on = pc.on ? '1' : '';
  const home = state?.home || {}, jobs = state?.jobs || [];
  fill('#due', (home.upcoming || []).map(a => item(`${a.name} ${a.role || ''}`.trim(), `${dday(a.due, home.today)} · ${a.due} · ${a.stage}`)), '30일 안에 마감이 없어요.');
  fill('#events', (home.events || []).map(e => item(e.title, [e.day, e.time].filter(Boolean).join(' '))), '연결한 일정이 없어요.');
  fill('#recent', jobs.slice(0, 5).map(jobItem), 'PC의 네오를 켜면 기록이 여기에 보여요.');
  $('#practice').textContent = state ? `최근 7일 연습 ${home.week || 0}개 · 복습할 문제 ${home.due || 0}개` : '';
  fill('#jobs', jobs.map(jobItem), '아직 업무 기록이 없어요.');
  fill('#asked', requestList(state, waiting, sent()).slice(0, 20).map(r => item(r.title, r.text, r.job ? '#job/' + r.job : '')), '아직 보낸 요청이 없어요.');
  drawDesk(false);
}

// ---- 소식, 준비 and the skills: one slower file, read when one of those screens opens ----------------------------
let desk = null, deskAt = 0, deskMark = '';
const view = () => { const name = (location.hash.slice(1) || 'home').split('/')[0]; return name === 'apply' ? 'prep' : name; };
function drawDesk(always = true) {
  const mark = JSON.stringify([view(), desk, state?.applications, state?.home]);
  if (!always && mark === deskMark) return;                                 // a look that found nothing new leaves the screen alone
  deskMark = mark;
  if (view() === 'news') drawNews(desk, state);
  if (view() === 'prep') drawPrep(desk, state);
  if (view() === 'ask') drawSkills(desk, useSkill);
}
async function lookDesk() {
  if (!['news', 'prep', 'ask'].includes(view()) || Date.now() - deskAt < 60000) return;
  deskAt = Date.now();
  try { desk = await gate.desk() || desk; } catch { deskAt = 0; }          // look() already says what is wrong
  drawDesk(false);
}
function useSkill(skill) {
  const mode = $('#mode');
  $('#task').value = skill.task; $('#web').checked = skill.web;
  mode.value = [...mode.options].some(o => o.value === skill.mode) ? skill.mode : 'debate';
  $('#ask-note').textContent = ''; $('#task').focus();
}

async function drawJob(id) {
  const listed = (state?.jobs || []).find(j => String(j.id) === id);
  $('#job-title').textContent = listed?.task || '업무'; $('#job-meta').textContent = listed ? `${listed.status} · ${dbTime(listed.created)}` : '';
  $('#job-task').textContent = ''; $('#job-copy').hidden = true;
  $('#job-result').replaceChildren(node('p', '불러오는 중…', { class: 'muted' }));
  let job;
  try { job = await gate.job(id); } catch (e) { $('#job-result').replaceChildren(node('p', e.message, { class: 'note' })); return; }
  if (location.hash !== '#job/' + id) return;
  if (!job) { $('#job-result').replaceChildren(node('p', '폰에서는 최근 업무의 결과만 볼 수 있어요. 이 업무는 PC에서 열어 주세요.')); return; }
  $('#job-task').textContent = job.task;
  $('#job-result').replaceChildren(...blocks(job.result).map(b => {
    if (b.kind === 'ul') { const ul = node('ul'); ul.append(...b.items.map(t => rich(node('li'), t))); return ul; }
    if (b.kind === 'pre') return node('pre', b.text);
    return rich(node(b.kind === 'h' ? 'h3' : 'p', null, b.kind === 'p' ? { class: 'plain' } : {}), b.text);
  }));
  if (!job.result) $('#job-result').replaceChildren(node('p', '아직 결과가 없어요.', { class: 'muted' }));
  if (job.cut) $('#job-result').append(node('p', '결과가 길어 앞부분만 보여요. 전체는 PC에서 볼 수 있어요.', { class: 'muted' }));
  $('#job-copy').hidden = !job.result;
  $('#job-copy').onclick = async () => { try { await navigator.clipboard.writeText(job.result); $('#job-copy').textContent = '복사했어요'; } catch { $('#job-copy').textContent = '복사하지 못했어요'; } };
}

// ---- moving around and looking again --------------------------------------------------------------------------
function show() {
  const id = location.hash.split('/')[1], name = ['home', 'jobs', 'job', 'ask', 'news', 'prep'].includes(view()) ? view() : 'home';
  for (const el of document.querySelectorAll('[id^=view-]')) el.hidden = el.id !== 'view-' + name;
  for (const a of document.querySelectorAll('#tabs a')) {
    if (a.hash === '#' + (name === 'job' ? 'jobs' : name)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  $('#foot').hidden = name !== 'home';
  scrollTo(0, 0);
  if (name === 'job') drawJob(id);
  drawDesk(); lookDesk();
}
async function look() {
  clearTimeout(timer);
  const mine = ++round;
  try {
    const [next, files] = await Promise.all([gate.state(), gate.waiting()]);
    if (mine !== round) return;
    state = next || state; waiting = files; $('#problem').hidden = true;
  } catch (e) {
    if (mine !== round) return;
    $('#problem').hidden = false; $('#problem').textContent = e.message;
    if (e.status === 401) { setup(e.message); return; }
  }
  draw(); lookDesk();
  if (document.visibilityState === 'visible') timer = setTimeout(look, LOOK);
}
function setup(message = '') {
  clearTimeout(timer); round++; gate = null;
  $('#setup').hidden = false; $('#app').hidden = $('#tabs').hidden = $('#pc').hidden = true; $('#key-note').textContent = message;
}
function enter(key) {
  gate = hub(key);
  $('#setup').hidden = true; $('#app').hidden = $('#tabs').hidden = false;
  show(); drawNeo(); look();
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
  try {
    await gate.send(draft);
    localStorage.setItem(SENT, JSON.stringify([{ id: draft.id, title: draft.task.split('\n')[0].slice(0, 80) }, ...sent()].slice(0, 20)));
    draft = null; $('#task').value = '';
    note.dataset.ok = '1'; note.textContent = pcStatus(state).on ? '보냈어요. PC가 곧 시작해요.' : '남겨 뒀어요. PC를 켜면 시작해요.';
    burst = Date.now() + 5000; drawNeo(); setTimeout(drawNeo, 5100);
    look();
  } catch (err) { note.textContent = err.message + ' 쓴 내용은 그대로 있어요.'; }
  $('#send').disabled = false;
};
$('#quick').onsubmit = e => {
  e.preventDefault();
  const text = $('#quick-task').value.trim();
  if (text) { $('#task').value = [$('#task').value.trim(), text].filter(Boolean).join('\n'); $('#quick-task').value = ''; }
  location.hash = '#ask'; setTimeout(() => $('#task').focus());
};
$('#forget').onclick = async () => {
  if (!confirm('이 폰에서 접속 키를 지울까요? 기록은 그대로 남아요.')) return;
  await forgetKey(); state = desk = null; deskAt = 0; waiting = []; setup();
};
addEventListener('hashchange', () => gate && show());
document.addEventListener('visibilitychange', () => { if (gate && document.visibilityState === 'visible') look(); });
const key = await loadKey();
if (key) enter(key); else setup();
