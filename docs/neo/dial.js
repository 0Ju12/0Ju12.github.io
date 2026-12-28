// The ring around NEO is today: midnight at the top, one turn is 24 hours. Lit up to now, with a mark for each thing at its hour.
import { dayMarks } from './core.js';
import { $, shape } from './dom.js';

const C = 160, R = 127;
const spot = (part, r) => { const a = part * 2 * Math.PI - Math.PI / 2; return [C + Math.cos(a) * r, C + Math.sin(a) * r].map(v => +v.toFixed(2)); };
let drawn = '';
export function drawDay(state, desk, now = Date.now()) {
  const d = dayMarks(state, desk, now), minute = Math.round(d.now * 1440) / 1440, mark = JSON.stringify([minute, d.marks]);
  $('#day-text').textContent = d.words;
  if (mark === drawn) return;
  drawn = mark;
  const parts = [shape('circle', { class: 'track', cx: C, cy: C, r: R })];
  if (minute > 0.002) parts.push(shape('path', { class: 'past', d: `M${spot(0, R)}A${R} ${R} 0 ${minute > 0.5 ? 1 : 0} 1 ${spot(minute, R)}` }));
  for (let h = 0; h < 24; h++) { const [a, b] = [spot(h / 24, R + 7), spot(h / 24, R + (h % 6 ? 10 : 14))]; parts.push(shape('path', { class: h % 6 ? 'tick' : 'tick big', d: `M${a}L${b}` })); }
  for (const h of [0, 6, 12, 18]) { const [x, y] = spot(h / 24, R + (h % 12 ? 25 : 23)); parts.push(shape('text', { x, y: y + 4, 'text-anchor': 'middle' }, h)); }
  for (const m of d.marks) { const [x, y] = spot(m.at, R); parts.push(shape('circle', { class: 'at ' + m.kind, cx: x, cy: y, r: 4.6 })); }
  const [a, b] = [spot(minute, R - 9), spot(minute, R + 9)];
  parts.push(shape('path', { class: 'now', d: `M${a}L${b}` }));
  $('#day').replaceChildren(...parts);
  $('#dial').setAttribute('aria-label', '오늘 하루. ' + (d.words || '아직 기록이 없어요'));
}
