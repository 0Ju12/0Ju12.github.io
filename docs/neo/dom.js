// Drawing helpers: text and elements only, never HTML.
import { inline } from './core.js';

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
export function fill(target, items, empty) { $(target).replaceChildren(...(items.length ? items : [node('li', empty, { class: 'muted' })])); }
export function rich(el, text) {
  for (const p of inline(text)) {
    if (!p.tag) el.append(p.text);
    else el.append(node(p.tag, p.text, p.href ? { href: p.href, target: '_blank', rel: 'noopener noreferrer' } : {}));
  }
  return el;
}
const SVG = 'http://www.w3.org/2000/svg';
export function shape(tag, attrs = {}, text) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text !== undefined) el.textContent = text;
  return el;
}
