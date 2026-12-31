import { hub, newRequest, pcStatus, homeFocus, requestList, doing, dbTime, jobStatus, jobKind, stuck, comingDays, dayText, watchView, usageView } from './core.js';
import { $, node, item, fill, article } from './dom.js';
import { drawNews, drawPrep, drawSkills, drawCareer } from './desk.js';
import { labShort } from './lab.js';
import { drawReport } from './reports.js';
import { drawDay } from './dial.js';
import {briefing, today} from './career.js';
import { drawNotes, sendNotes, forgetNotes, unsentNotes } from './notes.js';
import { drawHaewon } from './haewon.js';
import { drawSearch, drawDoc, giveSearch } from './search.js';
import { drawRoom, leavePrep } from './practice.js';
import { drawPeriods, forgetPeriods } from './period.js';
import { drawAlerts, forgetAlerts } from './alerts.js';
import { presence } from './look.js';
import { drawGuide } from './guide.js';
import { attached, preparing, clearFiles, allowFiles, extras, drawMade } from './files.js';
import { drawCard } from './insight.js';
import { drawQuestions, forgetAsks } from './questions.js';
import { drawPlans, forgetPlans, openPlans, readTask, againPlans } from './plans.js';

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
  await forgetAlerts(); forgetNotes(); forgetPeriods(); forgetPlans(); forgetAsks(); localStorage.removeItem(KEY); localStorage.removeItem(SENT);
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
  $('#doing').textContent = phase === 'offline' && pcStatus(state).lost ? 'PC 소식 없음' : WORDS[phase]; $('#doing-line').textContent = phase === 'done' ? '네오에게 요청을 남겼어요' : d.line;
  document.querySelectorAll('.seat').forEach((el, i) => el.classList.toggle('on', d.lit.includes(i)));
  neo?.show(phase, d.lit); drawDay(state, desk);
}

function jobItem(j) {
  const li = item(j.task.replace(/^#+\s*/, '') + (j.number > 1 ? ` (${j.number}번째 버전)` : ''), `${jobStatus(j)}, ${dbTime(j.created)}`, j.detail ? '#job/' + j.id : '');
  li.dataset.state = jobKind(j);
  return li;
}
// The whole list, with a heading where the day changes.
function jobDays(jobs) {
  const rows = [], name = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'long' });
  let last = '';
  for (const j of jobs) {
    const at = new Date(String(j.created || '').replace(' ', 'T') + 'Z'), day = Number.isNaN(at.getTime()) ? '' : name.format(at);
    if (day && day !== last) rows.push(node('li', day, { class: 'day' }));
    last = day || last;
    const row = jobItem(j);
    if (!j.status) row.querySelector('small').textContent = ['상태 미확인', dbTime(j.created)].filter(Boolean).join(', ');
    if (!j.detail) row.append(node('small', '상세 내용은 PC에서 확인해 주세요.'));
    rows.push(row);
  }
  return rows;
}

// Local to the full history. The counts follow the title query, before the status filter.
const jobFilters = $('#view-jobs .filters'), jobQuery = jobFilters.querySelector('input');
const jobButtons = jobFilters.querySelectorAll('[role=group] button'), jobReset = jobFilters.querySelector('.quiet');
let jobFilter = 'all';
function drawHistory() {
  const jobs = state?.jobs, snapshot = $('#view-jobs .snapshot'), summary = $('#view-jobs [role=status]');
  const pc = pcStatus(state), problem = !$('#problem').hidden;
  const available = Array.isArray(jobs);
  snapshot.hidden = !available || (pc.on && !problem);
  snapshot.textContent = snapshot.hidden ? '' : '마지막으로 받은 업무 기록이에요. 현재 상태와 다를 수 있어요.';
  jobFilters.hidden = !available || !jobs.length;
  if (jobFilters.hidden) {
    jobFilter = 'all'; jobQuery.value = ''; summary.textContent = '';
    const missing = problem ? '업무 기록을 불러오지 못했어요.' : !looked ? '불러오는 중…' : 'PC에서 네오를 연결하면 업무 기록이 여기에 보여요.';
    fill('#view-jobs #job-list', [], available ? '아직 업무 기록이 없어요. 가운데 요청 버튼으로 첫 일을 맡겨 보세요.' : missing);
    return;
  }
  const query = jobQuery.value.trim().toLowerCase();
  const counts = { all: 0, running: 0, waiting: 0, done: 0 };
  const matches = jobs.filter(job => {
    if (!job.task.toLowerCase().includes(query)) return false;
    const kind = jobKind(job), group = kind === 'queued' || kind === 'failed' ? 'waiting' : kind;
    counts.all++;
    if (Object.hasOwn(counts, group)) counts[group]++;
    return jobFilter === 'all' || jobFilter === group;
  });
  for (const button of jobButtons) {
    button.setAttribute('aria-pressed', String(button.value === jobFilter));
    button.querySelector('b').textContent = counts[button.value];
  }
  jobReset.disabled = jobFilter === 'all' && !jobQuery.value;
  const result = query || jobFilter !== 'all' ? `전체 ${jobs.length}건 중 ${matches.length}건` : '';
  if (summary.textContent !== result) summary.textContent = result;
  fill('#view-jobs #job-list', jobDays(matches), '조건에 맞는 업무가 없어요. 초기화를 눌러 전체 기록을 보세요.');
}
for (const button of jobButtons) button.onclick = () => { jobFilter = button.value; drawHistory(); };
jobQuery.oninput = drawHistory;
jobReset.onclick = () => {
  jobQuery.value = ''; jobFilter = 'all'; drawHistory(); jobButtons[0].focus();
};

function drawStuck() {
  const s = stuck(state), words = s && `최근 요청 ${s.n}개가 연달아 멈췄어요`;
  $('#stuck').hidden = $('#ask-stuck').hidden = !s;
  if (!s) return;
  const why = s.why || 'PC의 네오에서 ChatGPT와 Claude 연결을 확인해 주세요.';
  $('#stuck-title').textContent = words; $('#stuck-why').textContent = why;
  $('#ask-stuck').textContent = `${words}. 지금 보내도 멈출 수 있어요. ${why}`;
}
function drawToday() {
  const home = state?.home || {}, focus = homeFocus(state), near = comingDays(home).find(x => x.due), old = focus.online ? '' : ', PC가 꺼지기 전 기준';
  $('#focus-due').textContent = near ? near.left : focus.due === null ? '—' : '';
  $('#focus-due-note').textContent = near ? near.title : focus.due === null ? '일정 연결 전' : '30일 안에 없어요';
  $('#focus-work').textContent = focus.active === null ? '—' : focus.active || '';
  $('#focus-work-note').textContent = focus.active === null ? '업무 연결 전' : (focus.active ? `${focus.active}건 하는 중` : '하는 일이 없어요') + old;
  const lab = labShort(desk, state);
  $('#focus-lab').textContent = lab.made ? `${lab.passed}/${lab.made}` : ''; $('#focus-lab-note').textContent = desk ? lab.text : deskSeen ? 'PC에서 네오를 켜면 보여요' : '불러오는 중…';
  const watch = watchView(desk, state);
  $('#focus-watch').textContent = watch.done || ''; $('#focus-watch-note').textContent = desk ? watch.short : deskSeen ? 'PC에서 네오를 켜면 보여요' : '불러오는 중…';
  $('#focus-practice').textContent = home.due || ''; $('#focus-practice-note').textContent = home.due ? `복습할 문제 ${home.due}개` : `최근 7일 연습 ${home.week || 0}개`;
}

function drawUsage() {
  const rows = usageView(desk);
  $('#usage').hidden = !rows;                                                // a PC older than this card sends no numbers
  if (!rows) return;
  fill('#usage-list', rows.map(r => {
    const li = node('li', null, { 'data-model': r.id }), head = node('div', null, { class: 'who' });
    head.append(node('b', r.name), node('small', r.at)); li.append(head);
    for (const w of r.windows) {
      const line = node('div', null, { class: 'left', 'data-level': w.level });
      line.append(node('span', w.label), node('strong', w.left === null ? '—' : w.left + '% 남음'));
      if (w.left !== null) line.append(node('progress', null, { max: '100', value: String(w.left), 'aria-label': `${r.name} ${w.label} 남은 양` }));
      if (w.text) line.append(node('small', w.text));
      li.append(line);
    }
    if (r.note) li.append(node('p', r.note, { class: 'muted' }));
    return li;
  }), 'PC에서 ChatGPT나 Claude를 찾지 못했어요.');
}

// A small change for the PC (an alert turned on, an application marked): sent like a request, and the page looks again at once.
async function sendSmall(request) {
  const current = gate;
  if (!current) throw new Error('연결이 끊겼어요.');
  try { await current.send(request); } catch (e) { if (gate === current && lostConnection(e)) setup(e.message); throw e; }
  if (gate === current) look();
}
let jobMark = '';
function draw() {
  drawNeo();
  const pc = pcStatus(state);
  $('#pc').hidden = false; $('#pc').textContent = !looked && !state ? '확인하는 중' : state?.pc && !pc.on ? pc.lost ? 'PC 소식 없음' : 'PC 꺼짐' : pc.text; $('#pc').title = pc.text; $('#pc').dataset.on = pc.on ? '1' : '';
  const home = state?.home || {}, jobs = state?.jobs || [];
  // Only report counts from the actual synchronized snapshot. Offline PC counts are explicitly historical.
  for (const el of document.querySelectorAll('[data-from-pc], #phone-focus')) el.hidden = !state;
  $('#link-pc').hidden = Boolean(state) || !looked;                         // only after a real look found no PC records
  drawToday(); drawUsage(); drawStuck(); allowFiles(state);
  const auto=$('#mode option[value=auto]'), ready=state?.capabilities?.auto_route===true;auto.disabled=!ready;auto.textContent=ready?'자동 (요청에 맞춰 선택)':'자동 (PC 업데이트 후 사용)';if(!ready&&$('#mode').value==='auto')$('#mode').value='debate';
  $('#coming').hidden = !comingDays(home).length;
  fill('#due', comingDays(home).slice(0, 6).map(x => {
    const li = node('li', null, { 'data-kind': x.due ? 'due' : 'event' }), box = node('div');
    box.append(node('span', x.title), node('small', [dayText(x.day), x.text].filter(Boolean).join(', ')));
    li.append(node('b', x.left), box); return li;
  }), '30일 안에 마감이나 일정이 없어요.');
  fill('#recent', jobs.slice(0, 3).map(jobItem), 'PC의 네오를 켜면 기록이 여기에 보여요.');
  drawHistory();
  fill('#asked', requestList(state, waiting, sent()).slice(0, 20).map(r => item(r.title, r.text, r.job ? '#job/' + r.job : '')), '아직 보낸 요청이 없어요.');
  drawQuestions(state, sendSmall, openJobId()); drawNotes(state, waiting); drawAlerts(state, sendSmall); drawPlans(state, sendSmall, planHow, () => { $('#task').value = ''; }); showHaewon(); drawHomeCareer(); drawDesk(false);
  if (drawPeriods(desk, state)) deskAt = 0;                                  // the PC took a new period: its records changed with it
  if (view() === 'job') {                                                    // an open job follows its own progress
    const id = location.hash.split('/')[1], listed = jobs.find(j => String(j.id) === id), mark = id + jobStatus(listed);
    if (jobMark && mark !== jobMark) drawJob(id);
    jobMark = mark;
  }
}

// ---- 소식, 준비 and the skills: one slower file, read when one of those screens opens ----------------------------
let desk = null, deskAt = 0, deskMark = '', deskSeen = false;
let careerRaw=null, careerAt=0;
function drawHomeCareer(){
  const feed = briefing(careerRaw);
  $('#focus-career').textContent = feed ? feed.rows.length : '—';
  $('#focus-career-note').textContent = feed ? '오늘 볼 공고 '+feed.rows.length+'건' : '새 브리핑을 기다려요';
  drawCareer('#career-home-list','#career-home-status',feed,desk?.prep?.posts,state?.home?.today||today(),2);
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
const view = () => { const name = (location.hash.slice(1) || 'home').split('/')[0]; return { apply: 'prep', news: 'lab' }[name] || name; };
const planHow = () => ({ mode: $('#mode').value, web: $('#web').checked, files: attached().length, bad: $('#mode').value === 'analyze' ? '데이터 분석은 파일이 필요해서 예약할 수 없어요. 처리 방식을 바꿔 주세요.' : '' });
for (const id of ['#mode', '#web']) $(id).addEventListener('change', againPlans);
function drawDesk(always = true) {
  const mark = JSON.stringify([view(), location.hash, deskSeen, pcStatus(state).on, desk, briefing(careerRaw), state?.applications, state?.home?.today, state?.home?.goals, view() === 'lab' && (state?.jobs || []).map(j => [j.id, jobKind(j)])]);
  if (!always && mark === deskMark) return;                                 // a look that found nothing new leaves the screen alone
  deskMark = mark;
  if (view() === 'lab') drawNews(desk, state, location.hash.split('/')[1], deskSeen);
  if (view() === 'report') drawReport(desk, location.hash.split('/')[1], deskSeen);
  if (view() === 'prep') drawPrep(desk, state, briefing(careerRaw));
  if (view() === 'ask') {
    const box = $('#skill-box'), wasHidden = box.hidden;
    drawSkills(desk, useSkill);
    // The saved link can arrive before the first desk response.
    if (location.hash === '#ask/saved' && !box.hidden && (always || wasHidden)) {
      box.open = true;
      $('#skill-label').focus({ preventScroll: true });
      $('#skill-label').scrollIntoView({ block: 'start' });
    }
  }
  if (view() === 'guide') showGuide();
}
// 할 수 있는 일: redrawn only when something it says has changed, so an open part and the place on the page stay.
let guideMark = '', guideAt = 0, guideText = '';
function showGuide() {
  const id = location.hash.split('/')[1] || '', pc = pcStatus(state), done = state ? {} : null;
  for (const j of state?.jobs || []) if (jobKind(j) === 'done') done[j.mode] = (done[j.mode] || 0) + 1;
  const live = { here: 'phone', files: state?.capabilities?.files === true, pc: pc.on ? 'on' : state?.pc ? 'off' : '', needs: desk?.lab?.needs || null, done }, mark = JSON.stringify([id, live]);
  if (mark === guideMark) return;
  guideMark = mark;
  drawGuide($('#view-guide'), id, live, {
    start: job => {
      const typed = $('#task').value.trim(), task = typed && typed !== guideText.trim() ? typed + '\n\n' + job.task : job.task;   // words already typed stay
      guideText = task; document.dispatchEvent(new CustomEvent('neo:ask', { detail: { task, web: Boolean(job.web), mode: job.mode, make: job.make } }));
    },
    open: job => { location.hash = job.open.phone; },
  });
  if (!id) scrollTo(0, guideAt);                                             // back from one job: the same place on the map
}
async function lookDesk() {
  if (!gate || !['home', 'lab', 'report', 'prep', 'ask', 'guide'].includes(view()) || Date.now() - deskAt < (view() === 'home' ? 300000 : 60000)) return;
  deskAt = Date.now(); const current = gate;
  try {
    const next = await current.desk();
    if (gate !== current) return;
    desk = next; deskSeen = true;
  } catch (e) {
    if (gate !== current) return;
    deskAt = 0;
    if (lostConnection(e)) { setup(e.message); return; }
  }
  drawNeo(); drawToday(); drawUsage(); drawHomeCareer();drawDesk(false);drawPeriods(desk, state);
}
function useSkill(skill, selectGap = false) {
  const mode = $('#mode'), task = $('#task');
  task.value = skill.task; $('#web').checked = skill.web;
  mode.value = [...mode.options].some(o => o.value === skill.mode && !o.disabled) ? skill.mode : 'debate';
  mode.dataset.wish = skill.mode;                                            // 데이터 분석 opens once a table is attached
  if (skill.make !== undefined) $('#make').value = skill.make;
  // Focus the first part to fill in, not the end of a long example.
  const gap = selectGap && /\[[^\]]+\]/.exec(task.value);
  if (gap) task.setSelectionRange(gap.index, gap.index + gap[0].length);
  else task.setSelectionRange(0, 0);
  $('#ask-note').textContent = ''; scrollTo(0, 0); task.focus();
}

// 분석 맡기기 on a video or a repository: the words are put in the form, sending stays a press of its own.
document.addEventListener('neo:ask', e => { location.hash = '#ask'; setTimeout(() => {
  useSkill({ mode: 'debate', ...e.detail }, true);
}); });

// A new collecting period from 실험실 (period.js). It changes a setting on the PC and starts nothing here.
document.addEventListener('neo:period', async e => {
  const { request, done } = e.detail, current = gate;
  if (!current) return;
  try { await current.send(request); if (gate !== current) return; done(''); look(); } catch (err) {
    if (gate !== current) return;
    if (lostConnection(err)) { setup(err.message); return; }
    done(err.message);
  }
});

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

// A video analysis opens as one card with its text folded below; every other result is just its text.
let cardOfJob = '';
function resultCard(id, result) {
  const words = $('#job-words'), drawn = drawCard($('#job-card'), result), mark = drawn ? id : '';
  words.querySelector('summary').hidden = !drawn; words.classList.toggle('ins-text', drawn);
  if (!drawn) words.open = true; else if (cardOfJob !== mark) words.open = false;                  // a refresh leaves an opened text open
  cardOfJob = mark;
}

const openJobId = () => Number(/^#job\/(\d+)$/.exec(location.hash)?.[1] || 0);
async function drawJob(id) {
  drawQuestions(state, sendSmall, Number(id));
  const listed = (state?.jobs || []).find(j => String(j.id) === id);
  $('#job-title').textContent = listed?.task || '업무'; $('#job-meta').textContent = listed ? [jobStatus(listed), dbTime(listed.created), listed.route_reason].filter(Boolean).join(', ') : '';
  $('#job-task').textContent = ''; $('#job-copy').hidden = $('#job-again').hidden = $('#job-files').hidden = $('#job-change').hidden = true; $('#job-copy').textContent = '결과 복사';
  $('#job-result').replaceChildren(node('p', '불러오는 중…', { class: 'muted' }));
  if (cardOfJob !== id) resultCard(id, '');
  let job; const current = gate;
  if (!current) return;
  try { job = await current.job(id); } catch (e) {
    if (gate !== current) return;
    if (lostConnection(e)) { setup(e.message); return; }
    if (location.hash === '#job/' + id) resultCard(id, ''), $('#job-result').replaceChildren(node('p', e.message, { class: 'note' }));
    return;
  }
  if (gate !== current || location.hash !== '#job/' + id) return;
  if (!job) { resultCard(id, ''); $('#job-result').replaceChildren(node('p', '폰에서는 최근 업무의 결과만 볼 수 있어요. 이 업무는 PC에서 열어 주세요.')); return; }
  $('#job-task').textContent = job.task;
  article('#job-result', job.result); resultCard(id, job.result);
  const video = cardOfJob && /^영상:[ \t]*(\S.*)$/m.exec(job.task || '');
  if (video) $('#job-title').textContent = video[1].trim();                                        // the video's own name over its card
  drawMade($('#job-files'), job, async f => { try { return await current.file(f); } catch (e) { if (gate === current && lostConnection(e)) setup(e.message); throw e; } });
  drawChange(job);
  const kind = jobKind(job);
  if (!job.result) $('#job-result').replaceChildren(kind === 'failed' ? node('p', job.reason ? '결과를 내지 못하고 멈췄어요. ' + job.reason : '결과를 내지 못하고 멈췄어요. 이유는 PC의 업무 기록에 남아 있어요.', { class: 'alert' })
    : node('p', kind === 'cancelled' ? '끝나기 전에 취소한 업무예요.' : kind === 'queued' ? listed?.asking ? '답을 주시면 시작해요. 끝나면 여기에 결과가 나와요.' : '차례를 기다리고 있어요. 끝나면 여기에 결과가 나와요.' : '아직 하는 중이에요. 끝나면 여기에 결과가 나와요.', { class: 'muted' }));
  $('#job-again').hidden = !['failed', 'cancelled'].includes(kind) || !job.task;
  $('#job-again').onclick = () => { $('#task').value = job.task; const mode = $('#mode'); if ([...mode.options].some(o => o.value === job.mode && !o.disabled)) mode.value = job.mode; $('#ask-note').textContent = ''; location.hash = '#ask'; };
  if (job.cut) $('#job-result').append(node('p', '결과가 길어 앞부분만 보여요. 전체는 PC에서 볼 수 있어요.', { class: 'muted' }));
  if (job.result && Array.isArray(job.reports) && job.reports.length) $('#job-result').append(node('p', '네오가 참고한 실험 보고서: ' + job.reports.filter(t => typeof t === 'string').slice(0, 3).join(' / '), { class: 'muted' }));
  $('#job-copy').hidden = !job.result;
  $('#job-copy').onclick = async () => { try { await navigator.clipboard.writeText(job.result); $('#job-copy').textContent = '복사했어요'; } catch { $('#job-copy').textContent = '복사하지 못했어요'; } };
}

// A change to a finished job: the PC makes the next version from the one shown here. One try keeps one number, as on 새 요청.
let change = null;
function drawChange(job) {
  $('#job-change').hidden = !(job.parent_ok === true && state?.capabilities?.files === true && jobKind(job) === 'done');
  if (change?.parent !== job.id) { change = null; $('#change').value = ''; $('#change-note').textContent = ''; }
  $('#job-change').onsubmit = async e => {
    e.preventDefault();
    const task = $('#change').value, note = $('#change-note'), current = gate; note.dataset.ok = '';
    if (!task.trim() || !current) return;
    if (!change || change.task !== task.trim()) change = newRequest(task, 'auto', false, undefined, { parent: job.id });
    const asked = change;
    $('#change-send').disabled = true; note.textContent = '보내는 중…';
    try {
      await current.send(asked);
      if (gate !== current) return;
      localStorage.setItem(SENT, JSON.stringify([{ id: asked.id, title: asked.task.split('\n')[0].slice(0, 80) }, ...sent().filter(s => s.id !== asked.id)].slice(0, 20)));
      change = null; $('#change').value = ''; note.dataset.ok = '1'; note.textContent = pcStatus(state).on ? '보냈어요. 새 버전이 업무 목록에 나타나요.' : '남겨 뒀어요. PC를 켜면 시작해요.'; look();
    } catch (err) {
      if (gate !== current) return;
      if (lostConnection(err)) { setup(err.message); return; }
      note.textContent = err.message + ' 쓴 내용은 그대로 있어요.';
    } finally { $('#change-send').disabled = false; }
  };
}

// ---- moving around and looking again --------------------------------------------------------------------------
let searchAt = 0;                          // coming back from a find lands on the same place in the list
addEventListener('scroll', () => { if (gate && !$('#view-search').hidden && view() === 'search') searchAt = scrollY; if (gate && location.hash === '#guide' && $('#view-guide').dataset.at === 'all') guideAt = scrollY; }, { passive: true });
const TITLES = { home: '네오', jobs: '업무', job: '업무', ask: '새 요청', lab: '실험실', prep: '준비', notes: '메모', search: '검색', doc: '기록', guide: '할 수 있는 일', report: '실험 보고서' };
function show() {
  const id = location.hash.split('/')[1], name = ['home', 'jobs', 'job', 'ask', 'lab', 'prep', 'notes', 'search', 'doc', 'guide', 'report'].includes(view()) ? view() : 'home';
  for (const el of document.querySelectorAll('[id^=view-]')) el.hidden = el.id !== 'view-' + name;
  for (const a of document.querySelectorAll('#tabs a')) {
    if (a.hash === '#' + ({ job: 'jobs', notes: 'home', guide: 'ask', report: 'lab' }[name] || name)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  $('#title').textContent = TITLES[name]; document.body.dataset.view = name; jobMark = '';
  $('#foot').hidden = name !== 'home';
  if (drawRoom(name === 'prep', gate.repo)) $('#view-prep').hidden = true;
  if (name === 'search') $('#find').setAttribute('aria-current', 'page'); else $('#find').removeAttribute('aria-current');
  if (name !== 'guide') { guideAt = 0; guideMark = ''; }
  scrollTo(0, name === 'search' ? searchAt : name === 'guide' && !id ? guideAt : 0);
  if (name === 'job') drawJob(id);
  if (name === 'search' || name === 'doc') { giveSearch(index, state); if (name === 'search') { drawSearch(); scrollTo(0, searchAt); if (!$('#q').value) $('#q').focus(); } else drawDoc(id); lookIndex(); }
  drawHomeCareer();drawDesk(); lookDesk(); lookCareer(); lookHaewon();
  if (name === 'ask' && id === 'later') openPlans();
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
  state = desk = index = careerRaw = null; looked = deskSeen = false; jobMark = ''; waiting = []; handed = []; deskAt = indexAt = careerAt = handedAt = 0;
  deskMark = ''; searchAt = 0; draft = null; burst = 0; giveSearch(null, null);
  $('#send').disabled = false;
  $('#job-copy').onclick = $('#job-again').onclick = null; $('#job-copy').hidden = $('#job-again').hidden = true;
  $('#job-task').textContent = ''; $('#job-result').replaceChildren(); $('#job-files').replaceChildren(); $('#change').value = ''; change = null; $('#job-change').onsubmit = null; clearFiles();
  $('#app').hidden = $('#pc').hidden = $('#find').hidden = true; $('#key-note').textContent = message;
  alone();
}
// Without a key nothing opens, 준비 included.
function alone() {
  const prep = view() === 'prep';
  $('#title').textContent = '네오'; document.body.dataset.view = 'setup';
  drawRoom(false, null); $('#setup').hidden = false; $('#tabs').hidden = true;
  if (prep && !$('#key-note').textContent) $('#key-note').textContent = '네오를 연결하면 준비 공간이 바로 열려요.';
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
  if (preparing()) { note.textContent = '파일을 준비하고 있어요. 잠깐 뒤에 눌러 주세요.'; return; }
  // The same words keep the same request number until they arrive, so trying again cannot start the work twice.
  const mode = $('#mode').value, web = $('#web').checked, more = extras(), files = more.files ? attached().slice() : [];
  if (!draft || JSON.stringify(draft) !== JSON.stringify(newRequest(task, mode, web, draft.id, more))) draft = newRequest(task, mode, web, undefined, more);
  $('#send').disabled = true; note.textContent = '보내는 중…';
  const current = gate, requested = draft;
  if (!current) { $('#send').disabled = false; return; }
  try {
    await current.send(requested, files, (n, all) => { if (gate === current) note.textContent = `파일 보내는 중… ${n}/${all}`; });
    if (gate !== current) return;
    localStorage.setItem(SENT, JSON.stringify([{ id: requested.id, title: requested.task.split('\n')[0].slice(0, 80) }, ...sent()].slice(0, 20)));
    draft = null; $('#task').value = ''; clearFiles();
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
  location.hash = '#ask'; setTimeout(() => { $('#task').focus(); readTask(); });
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
