// Notes: written here, kept on this phone until GitHub has them, and put into the PC's inbox by the PC.
import { newNote, noteView, pcStatus, dayText, oneLine } from './core.js';
import { $, node } from './dom.js';

const KEY = 'neo.phone.notes', TOP = 3;
const mine = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const keep = list => localStorage.setItem(KEY, JSON.stringify(list));
export const unsentNotes = () => mine().filter(m => m.unsent).length;
export const forgetNotes = () => localStorage.removeItem(KEY);
const changed = () => document.dispatchEvent(new Event('neo:notes'));
let editing = '', drawn = '', busy = false, pcOn = false;
const mark = n => `${n.day} ${n.time} ${n.text}`;

function change(act, note, text) { keep([...mine(), { ...newNote(act, note, text), unsent: true }]); changed(); }

// One at a time and in order. What does not get through stays here and goes with the next look.
export async function sendNotes(gate, sent) {
  if (busy) return;
  busy = true;
  let any = false;
  try {
    for (let next; (next = mine().find(m => m.unsent));) {
      const { unsent, ...file } = next;
      await gate.send(file);
      keep(mine().map(m => m.id === next.id ? { ...file, sent: Date.now() } : m)); any = true;
    }
  } catch { /* look() says what is wrong; the note says that it is still on the phone */ }
  busy = false;
  if (any) sent();
}

function row(n, done, brief = false) {
  const li = node('li', null, n.pending ? { class: 'pending' } : {}), tick = node('button', null, { type: 'button', class: 'tick', 'aria-label': (done ? '다시 열기: ' : '끝냄: ') + n.text, 'aria-pressed': done });
  tick.disabled = Boolean(n.pending); tick.onclick = () => change(done ? 'open' : 'done', n);
  if (!brief && !n.pending) {
    tick.textContent = done ? '다시 열기' : '완료';
    tick.setAttribute('aria-label', tick.textContent + ': ' + n.text);
  }
  if (!done && !brief && editing === mark(n) && !n.pending) {
    const form = node('form', null, { class: 'reword' }), box = node('textarea', null, { rows: 2, maxlength: 1000, 'aria-label': '메모 고치기' }), save = node('button', '저장'), stop = node('button', '취소', { type: 'button', class: 'quiet' });
    box.value = n.text; stop.onclick = () => { editing = ''; changed(); };
    form.onsubmit = e => { e.preventDefault(); const text = oneLine(box.value); editing = ''; if (text && text !== n.text) change('edit', n, text); else changed(); };
    form.append(box, save, stop); li.append(tick, form);
    return li;
  }
  const words = node(done || n.pending ? 'div' : 'button', null, { class: 'words', ...(done || n.pending ? {} : { type: 'button' }) });
  const meta = node('small', `${dayText(n.day)} ${n.time}`);
  if (n.pending) {
    const status = n.unsent ? '아직 이 폰에만 있어요' : pcOn ? 'PC에 전하는 중' : 'PC를 켜면 저장돼요';
    if (brief) meta.textContent += ', ' + status;
    else meta.append(node('b', status, { class: n.unsent || !pcOn ? 'waiting' : '' }));
  } else if (!brief && !done) meta.append(node('b', '수정'));
  words.append(node('span', n.text), meta);
  if (!done && !n.pending) words.onclick = () => { editing = mark(n); if (location.hash !== '#notes') location.hash = '#notes'; changed(); $('#notes-open textarea')?.focus(); };
  li.append(tick, words);
  return li;
}

export function drawNotes(state, waiting) {
  const seen = noteView(state, waiting, mine());
  if (seen.left.length !== mine().length) keep(seen.left);
  pcOn = pcStatus(state).on;
  // Local unsent notes count too; missing state is not a confirmed zero.
  $('#focus-notes').textContent = state || seen.open.length ? seen.open.length || '' : '—';
  $('#focus-notes-note').textContent = seen.open[0]?.text || '남은 메모가 없어요';
  const line = $('#notes-line');
  const summary = !state ? 'PC 메모를 아직 불러오지 못했어요.'
    : seen.open.length ? `열린 메모 ${seen.open.length}개` : '열린 메모가 없어요. 떠오른 생각을 적어 두세요.';
  if (line.textContent !== summary) line.textContent = summary;
  const now = JSON.stringify([seen, editing, pcOn]);
  if (now === drawn) return;                                 // typing in a note is not disturbed by a look that found nothing new
  drawn = now;
  const typing = $('#notes-open .reword textarea'), typed = typing?.value, held = typing && typing === document.activeElement;
  $('#notes-top').replaceChildren(...seen.open.slice(0, TOP).map(n => row(n, false, true)));
  $('#notes-all').textContent = seen.open.length > TOP ? `${seen.open.length}개 모두 보기` : '모두 보기';
  $('#notes-open').replaceChildren(...seen.open.map(n => row(n, false)));
  const again = $('#notes-open .reword textarea');
  if (again && typed !== undefined) { again.value = typed; if (held) again.focus(); }        // a new list arrived in the middle of a sentence
  $('#notes-over').hidden = !seen.done.length;
  $('#notes-over h2').textContent = `끝낸 메모 ${seen.done.length}개`;
  $('#notes-done').replaceChildren(...seen.done.map(n => row(n, true)));
  $('#notes-refused').replaceChildren(...seen.refused.map(r => {
    const li = node('li', null, { class: 'refused' }), words = node('div', null, { class: 'words' }), gone = node('button', '지우기', { type: 'button', class: 'quiet' });
    words.append(node('span', r.text), node('small', r.why)); gone.onclick = () => { keep(mine().filter(m => m.id !== r.id)); changed(); };
    li.append(words, gone); return li;
  }));
}

for (const form of document.querySelectorAll('[data-jot]')) {
  const box = form.querySelector('textarea'), fit = () => { box.style.setProperty('height', 'auto'); box.style.setProperty('height', box.scrollHeight + 2 + 'px'); };
  box.oninput = fit;
  box.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
  form.onsubmit = e => { e.preventDefault(); if (!oneLine(box.value)) return; change('add', { text: box.value }); box.value = ''; fit(); };
}
