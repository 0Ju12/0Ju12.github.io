// Drawing helpers: text and elements only, never HTML.
import { inline, blocks } from './core.js';

export const $ = s => document.querySelector(s);
export function node(tag, text, attrs = {}) {
  const el = document.createElement(tag);
  if (text !== undefined && text !== null) el.textContent = text;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}
export function item(title, detail, href) {
  const li = node('li'), box = href ? node('a', null, { href }) : li;
  box.append(node('span', title), node('small', detail));
  if (href) li.append(box);
  return li;
}
// A list that has not changed is left alone, so a finger, the focus and an open entry stay where they are.
export function fill(target, items, empty) {
  const list = $(target), next = list.cloneNode(false);
  next.append(...(items.length ? items : [node('li', empty, { class: 'muted' })]));
  if (!next.isEqualNode(list)) list.replaceChildren(...next.childNodes);
}
export function rich(el, text) {
  for (const p of inline(text)) {
    if (!p.tag) el.append(p.text);
    else el.append(node(p.tag, p.text, p.href ? { href: p.href, target: '_blank', rel: 'noopener noreferrer' } : {}));
  }
  return el;
}
function grid({ head, rows }) {
  const box = node('div', null, { class: 'grid', tabindex: 0, role: 'group', 'aria-label': '표' }), table = node('table'), body = node('tbody');
  const line = (tag, cells) => { const tr = node('tr'); tr.append(...cells.map(c => rich(node(tag), c))); return tr; };
  if (head) { const top = node('thead'); top.append(line('th', head)); table.append(top); }
  body.append(...rows.map(r => line('td', r)));
  table.append(body); box.append(table);
  if (Math.max(...[head || [], ...rows].map(r => r.length)) > 2) box.classList.add('wide');
  return box;
}
function drawing({ kind, title, items }) {
  const fig = node('figure', null, { class: 'drawn drawn-' + kind }), list = node(kind === 'flow' ? 'ol' : 'ul'), most = Math.max(1, ...items.map(x => +x[1] || 0));
  list.append(...items.map(x => {
    const li = node('li');
    if (kind === 'flow') { li.textContent = x; return li; }
    li.append(node('span', x[0]), node('strong', typeof x[1] === 'number' ? x[1].toLocaleString('ko-KR') : x[1]));
    if (kind === 'bar') { const track = node('i', null, { 'aria-hidden': 'true' }), part = node('b'); part.style.setProperty('--w', (x[1] / most * 100).toFixed(1) + '%'); track.append(part); li.append(track); }
    return li;
  }));
  fig.append(node('figcaption', title), list);
  return fig;
}
export function article(target, text) {
  $(target).replaceChildren(...blocks(text).map(b => {
    if (b.kind === 'ul' || b.kind === 'ol') { const list = node(b.kind, null, b.start > 1 ? { start: b.start } : {}); list.append(...b.items.map(t => rich(node('li'), t))); return list; }
    if (b.kind === 'pre') return node('pre', b.text);
    if (b.kind === 'table') return grid(b);
    if (b.title) return drawing(b);
    return rich(node(b.kind === 'h' ? 'h3' : 'p', null, b.kind === 'p' ? { class: 'plain' } : {}), b.text);
  }));
}
const SVG = 'http://www.w3.org/2000/svg';
export function shape(tag, attrs = {}, text) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text !== undefined) el.textContent = text;
  return el;
}
