// 파일 주고받기: photos and documents that go to the PC with a request, and the finished files that come back.
// What is chosen stays in this page's memory until 보내기. A photo is drawn again on the phone first, which makes it small and
// leaves out the place and time a camera hides in it.
import { $, node } from './dom.js';

export const MAX_FILES = 5, MAX_PHOTO = 1024 * 1024, MAX_DOC = 5 * 1024 * 1024, MAX_ALL = 15 * 1024 * 1024;
const PHOTO = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif', 'bmp', 'avif'], DOC = ['pdf', 'xlsx', 'pptx', 'hwpx', 'docx'];
const TEXT = ['txt', 'md', 'csv', 'tsv', 'json', 'py', 'js', 'ts', 'html', 'css', 'yaml', 'yml', 'log', 'sql'], DATA = ['csv', 'tsv', 'xlsx', 'json'];
const OLD = { hwp: '한글에서 HWPX나 PDF로 저장해 주세요.', xls: '엑셀에서 .xlsx로 저장해 주세요.', ppt: '파워포인트에서 .pptx로 저장해 주세요.', doc: 'Word에서 .docx로 저장해 주세요.' };
export const ending = name => { const at = String(name).lastIndexOf('.'); return at < 1 ? '' : name.slice(at + 1).toLowerCase(); };
export const sizeText = n => n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB';
export const KINDS = { pptx: 'PowerPoint', docx: 'Word', xlsx: 'Excel' };
const MIME = { pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };

// The same limits as the PC (convert.py, workflow.py), said before anything is sent. '' means it can go.
export function problem(name, size, photo = false) {
  const end = ending(name);
  if (OLD[end]) return `${name}: 옛 형식이에요. ${OLD[end]}`;
  if (!photo && !DOC.includes(end) && !TEXT.includes(end)) return `${name}: 네오가 읽을 수 없는 종류예요.`;
  if (!size) return `${name}: 빈 파일이에요.`;
  if (!photo && DOC.includes(end) && size > MAX_DOC) return `${name}: 문서는 5MB까지 보낼 수 있어요.`;
  if (size > MAX_PHOTO && (photo || TEXT.includes(end))) return `${name}: 글 파일은 1MB까지 보낼 수 있어요.`;
  return '';
}
export const isPhoto = file => PHOTO.includes(ending(file.name)) || /^image\//.test(file.type || '');
export const hasData = list => list.some(f => DATA.includes(ending(f.name)));
// A name the PC takes, and not the same twice: phones call every photo image.jpg.
export function freeName(name, taken) {
  const clean = String(name || '').normalize('NFC').replace(/[\\/\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim() || '파일';
  const end = ending(clean), base = (end ? clean.slice(0, -end.length - 1) : clean).slice(0, 90), tail = end ? '.' + end : '';
  let next = base + tail;
  for (let n = 2; taken.includes(next); n++) next = `${base} (${n})${tail}`;
  return next;
}
// Git's own fingerprint of the bytes. The request names it, and the PC takes nothing else.
export async function fingerprint(bytes) {
  const head = new TextEncoder().encode(`blob ${bytes.length}\0`), all = new Uint8Array(head.length + bytes.length);
  all.set(head); all.set(bytes, head.length);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', all))].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function smaller(file) {
  let picture;
  try { picture = await createImageBitmap(file); } catch { throw new Error(`${file.name}: 이 폰의 브라우저가 열지 못하는 사진이에요. 화면을 캡처해서 붙여 주세요.`); }
  const canvas = document.createElement('canvas'), ink = canvas.getContext('2d');
  try {
    for (const longest of [2000, 1600, 1200]) {
      const scale = Math.min(1, longest / Math.max(picture.width, picture.height));
      canvas.width = Math.max(1, Math.round(picture.width * scale)); canvas.height = Math.max(1, Math.round(picture.height * scale));
      ink.fillStyle = '#fff'; ink.fillRect(0, 0, canvas.width, canvas.height); ink.drawImage(picture, 0, 0, canvas.width, canvas.height);
      for (const quality of [.85, .7, .55]) {
        const out = await new Promise(done => canvas.toBlob(done, 'image/jpeg', quality));
        if (out && out.size <= MAX_PHOTO) return out;
      }
    }
  } finally { picture.close?.(); canvas.width = canvas.height = 0; }
  throw new Error(`${file.name}: 사진을 줄이지 못했어요. 잘라서 다시 붙여 주세요.`);
}

// ---- the list on 새 요청 ------------------------------------------------------------------------------------------
let chosen = [], busy = 0, can = false, run = 0;
export const attached = () => chosen;
export const preparing = () => busy > 0;
const tell = text => { $('#files-note').textContent = text; };
function draw() {
  $('#files').replaceChildren(...chosen.map((f, n) => {
    const li = node('li'), off = node('button', '빼기', { type: 'button', class: 'quiet', 'aria-label': f.name + ' 빼기' }), words = node('span');
    li.append(f.url ? node('img', null, { src: f.url, alt: '', width: 52, height: 52 }) : node('i', ending(f.name).slice(0, 4).toUpperCase(), { 'aria-hidden': 'true' }));
    words.append(node('b', f.name), node('small', sizeText(f.size) + (f.photo ? ', 위치 정보 뺌' : '')));
    off.onclick = () => { if (f.url) URL.revokeObjectURL(f.url); chosen.splice(n, 1); tell(''); draw(); };
    li.append(words, off); return li;
  }));
  $('#files-way').hidden = !chosen.length;
  const data = $('#mode option[value=analyze]'); data.disabled = !hasData(chosen);
  if (data.disabled && $('#mode').value === 'analyze') $('#mode').value = 'debate';
  if (!data.disabled && $('#mode').dataset.wish === 'analyze') { $('#mode').value = 'analyze'; $('#mode').dataset.wish = ''; }
}
async function add(files) {
  const mine = run, problems = [];
  busy++; tell('파일을 준비하는 중…');
  for (const file of files) {
    try {
      if (chosen.length >= MAX_FILES) throw new Error(`한 번에 ${MAX_FILES}개까지 붙일 수 있어요.`);
      const photo = isPhoto(file), body = photo ? await smaller(file) : file, given = photo ? file.name.replace(/\.[^.]*$/, '') + '.jpg' : file.name;
      const wrong = problem(given, body.size, photo);
      if (wrong) throw new Error(wrong);
      if (chosen.reduce((n, f) => n + f.size, 0) + body.size > MAX_ALL) throw new Error('파일은 합쳐서 15MB까지 보낼 수 있어요.');
      const bytes = new Uint8Array(await body.arrayBuffer()), sha = await fingerprint(bytes);
      if (mine !== run) return;                                            // sent or disconnected meanwhile
      if (chosen.some(f => f.sha === sha)) throw new Error(`${file.name}: 이미 붙인 파일이에요.`);
      chosen.push({ name: freeName(given, chosen.map(f => f.name)), size: bytes.length, sha, bytes, photo, url: photo ? URL.createObjectURL(body) : '' });
    } catch (e) { problems.push(e.message); }
  }
  if (mine !== run) return;
  busy--; tell([...new Set(problems)].join(' ')); draw();
}
export function clearFiles() {
  run++; busy = 0;
  for (const f of chosen) if (f.url) URL.revokeObjectURL(f.url);
  chosen = []; tell(''); draw(); $('#make').value = '';
}
// An older NEO on the PC takes no files: say so instead of losing them.
export function allowFiles(state) {
  can = state?.capabilities?.files === true;
  $('#files-box').hidden = $('#make-box').hidden = !can;
  $('#files-old').hidden = can || !state;
}
export const extras = () => can ? { ...(chosen.length ? { files: chosen.map(({ name, sha, size }) => ({ name, sha, size })) } : {}), ...($('#make').value ? { make: $('#make').value } : {}) } : {};
for (const id of ['#photos', '#docs']) $(id).onchange = e => { add([...e.target.files]); e.target.value = ''; };

// ---- finished files on a job ---------------------------------------------------------------------------------------
export const madeFiles = job => (Array.isArray(job?.files) ? job.files : []).filter(f => Number.isSafeInteger(f?.id) && Object.hasOwn(KINDS, f.kind) && typeof f.name === 'string' && f.name)
  .map(f => ({ id: f.id, kind: f.kind, name: f.name, size: Number.isFinite(f.size) ? f.size : 0, outline: (Array.isArray(f.outline) ? f.outline : []).filter(t => typeof t === 'string').slice(0, 13) }));
// Fetching takes a moment and a phone opens its save sheet only right after a touch, so it is two touches: 받기, then 저장.
export function drawMade(host, job, get) {
  host.replaceChildren(...madeFiles(job).map(f => {
    const li = node('li'), button = node('button', '받기', { type: 'button', 'aria-label': f.name + ' 받기' }), note = node('p', '', { class: 'note', role: 'status' }), more = node('details'), list = node('ol');
    li.append(node('b', f.name), node('small', `${KINDS[f.kind]}, ${sizeText(f.size)}`));
    if (f.outline.length) { list.append(...f.outline.map(t => node('li', t))); more.append(node('summary', f.kind === 'xlsx' ? '들어 있는 표' : '들어 있는 내용'), list); li.append(more); }
    let file = null;
    button.onclick = async () => {
      if (file) return save(file, note);
      button.disabled = true; button.textContent = '받는 중…'; note.textContent = '';
      try {
        const body = await get(f);
        if (!body) { note.textContent = '폰에는 최근 파일만 있어요. 이 파일은 PC의 네오에서 받아 주세요.'; button.textContent = '받기'; }
        else { file = new File([body], f.name, { type: MIME[f.kind] }); button.textContent = '폰에 저장'; button.setAttribute('aria-label', f.name + ' 폰에 저장'); note.dataset.ok = '1'; note.textContent = '받았어요. 한 번 더 누르면 저장하거나 열 수 있어요.'; }
      } catch (e) { note.dataset.ok = ''; note.textContent = e.message; button.textContent = '받기'; }
      button.disabled = false;
    };
    li.append(button, note); return li;
  }));
  host.hidden = !host.children.length;
}
async function save(file, note) {
  const touch = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (touch && navigator.canShare?.({ files: [file] })) {                   // a page on the iPhone's home screen cannot download
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = node('a', null, { href: URL.createObjectURL(file), download: file.name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  note.dataset.ok = '1'; note.textContent = '폰의 다운로드에 저장했어요.';
}
