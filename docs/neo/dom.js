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
export function article(target, text) {
  $(target).replaceChildren(...blocks(text).map(b => {
    if (b.kind === 'ul') { const ul = node('ul'); ul.append(...b.items.map(t => rich(node('li'), t))); return ul; }
    if (b.kind === 'pre') return node('pre', b.text);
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
