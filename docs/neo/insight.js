// The pictures of what NEO analysed: the map of technologies, YouTube beside GitHub, and one analysis on a single card.
// The same file serves the phone page (docs/neo/insight.js) and the PC app (neo_insight.js); change both. It draws text and
// shapes only, never HTML, asks no model and sends nothing. What a card shows is read out of the analysis' own words.

const SVG = 'http://www.w3.org/2000/svg';
const node = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) e.setAttribute(k, v); e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== '')); return e; };
const shape = (tag, attrs = {}, text) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; return e; };
const wide = (e, value) => { e.style.setProperty('--w', value); return e; };          // through the CSSOM: the phone page allows no style attribute
const list = v => Array.isArray(v) ? v : [], whole = v => Number.isInteger(v) && v >= 0 ? v : 0;

// ---- reading -------------------------------------------------------------------------------------------------------
// What insight_map.py sent, checked: a picture must not break on a record from another version.
export function insightView(data) {
  if (!data || typeof data !== 'object' || !data.videos || !Array.isArray(data.topics)) return null;
  const topics = data.topics.filter(t => t && typeof t.name === 'string').map(t => ({ name: t.name, videos: whole(t.videos), sure: Math.min(whole(t.sure), whole(t.videos)), repos: whole(t.repos),
    score: Number.isFinite(t.score) ? t.score : null, items: list(t.items).filter(x => x && typeof x.title === 'string'), names: list(t.names).filter(n => typeof n === 'string') }));
  const links = list(data.links).filter(l => Array.isArray(l) && topics[l[0]] && topics[l[1]] && l[0] !== l[1] && l[2] > 0);
  return { videos: { n: whole(data.videos.n), sure: whole(data.videos.sure), grouped: whole(data.videos.grouped) }, repos: { n: whole(data.repos?.n), day: typeof data.repos?.day === 'string' ? data.repos.day : '' }, topics, links };
}
const share = (part, all) => all ? Math.round(part / all * 100) : 0;
const LEAST = 10, MANY = 8;             // fewer videos or repositories than LEAST say nothing yet; MANY in a hundred counts as often
export function compare(view) {
  const n = view.videos.n, m = view.repos.n;
  if (n < LEAST || m < LEAST) return { ready: false, both: [], video: [], github: [] };
  const rows = view.topics.map(t => ({ name: t.name, a: share(t.videos, n), b: share(t.repos, m) })), by = f => (x, y) => f(y) - f(x);
  return { ready: true, both: rows.filter(r => r.a >= MANY && r.b >= MANY).sort(by(r => r.a + r.b)).slice(0, 5),
    video: rows.filter(r => r.a >= MANY && r.b < MANY).sort(by(r => r.a)).slice(0, 4), github: rows.filter(r => r.a < MANY && r.b >= MANY).sort(by(r => r.b)).slice(0, 4) };
}

const plain = t => String(t || '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/[*`]+/g, '').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim();
// The first whole sentence, never cut in the middle of a number such as 1.5.
export function sentence(text, most = 90) {
  const t = plain(text), end = t.search(/[.!?](?=\s|$)/), one = end > 0 ? t.slice(0, end + 1) : t;
  return one.length <= most ? one : one.slice(0, one.lastIndexOf(' ', most - 1) > most / 2 ? one.lastIndexOf(' ', most - 1) : most - 1).replace(/[\s,·]+$/, '') + '…';
}
const section = (text, name) => new RegExp('^##\\s*' + name + '[^\\n]*\\n([\\s\\S]*?)(?=^##\\s|$(?![\\s\\S]))', 'm').exec(text)?.[1] || '';
function figures(text) {
  const out = [];
  for (const [, body] of text.matchAll(/```\s*neo-visual\s*\n([\s\S]*?)```/gi)) try { const v = JSON.parse(body); if (v && Array.isArray(v.items) && typeof v.title === 'string') out.push(v); } catch { /* a figure that cannot be read is left to the text */ }
  return out;
}
const bare = text => text.replace(/```[\s\S]*?```/g, '');
const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
// "- **이름:** 내용", "| 이름 | 내용 |", or a bold name on its own line with the words under it.
export function notes(text) {
  const out = [], lines = bare(text).split('\n');
  lines.forEach((line, i) => {
    if (/^\s*\|/.test(line)) { const [name, body] = cells(line); if (body && !/^[\s:|-]+$/.test(line) && !/^[\s|:-]+$/.test(lines[i + 1] || '')) out.push([plain(name), body]); return; }
    const m = /^\s*(?:[-*•]\s+|\d+[.)]\s+)?\*\*([^*]{1,90}?)\s*[:：]?\s*\*\*\s*[:：]?\s*(.*)$/.exec(line);
    if (!m) return;
    const body = m[2] || (lines.slice(i + 1).find(l => l.trim()) || '').replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '');
    if (body && !/^\s*(\||#|\*\*)/.test(body)) out.push([plain(m[1]), body]);
  });
  return out;
}
const SPAN = /(?:약\s*)?(?:반나절|하루|\d+(?:\.\d+)?\s*(?:분|시간|일))(?:\s*[~∼–-]\s*(?:반나절|하루|\d+(?:\.\d+)?\s*(?:분|시간|일)))?|(?:약\s*)?\d+(?:\.\d+)?\s*[~∼–-]\s*\d+(?:\.\d+)?\s*(?:분|시간|일)/;
function timeOf(text) {
  const said = notes(text).find(([k]) => /^예상.*시간/.test(k))?.[1];
  if (!said) return null;
  const open = t => t.replace(/\([^)]*\)/g, ' '), all = plain(said).split(/(?<=[.!?])\s+/).map(t => ({ t, m: [...open(t).matchAll(new RegExp(SPAN, 'g'))], bare: open(t) })).filter(p => p.m.length);
  const before = (p, m) => p.bare.slice(0, m.index), byHand = p => p.m.find(m => /직접|본인|사람이/.test(before(p, m))), own = all.find(byHand), one = own || all[0];
  if (!one) return null;
  const m = own ? byHand(own) : one.m.at(-1), ai = !own && /맡기|맡으면|제가|저에게|모델 실행|Claude/.test(before(one, m));
  return { value: (ai ? 'AI가 하면 ' : '') + m[0].replace(/\s+/g, ' ').trim(), note: sentence(one.t, 100) };
}
const FIT = [[/data-projects/i, 'data-projects'], [/personal-assistant/i, '네오 (personal-assistant)'], [/0ju12\.github\.io/i, '포트폴리오 사이트']];
function fitOf(text) {
  const out = [];
  for (const line of bare(text).split('\n')) {
    if (!/^\s*\|/.test(line)) continue;
    const [name, word = ''] = cells(line), known = FIT.find(([re]) => re.test(name)), said = plain(word);
    if (!known || out.some(f => f.name === known[1])) continue;
    const five = /^([1-5])(?:\.\d)?\s*(?:\/\s*5|점|$)/.exec(said), level = five ? +five[1] : /^매우 높/.test(said) ? 5 : /^높/.test(said) ? 4 : /^낮음?\s*[~–-]/.test(said) ? 2 : /^(보통|중간)/.test(said) ? 3 : /^(낮|없)/.test(said) ? 1 : null;
    if (level !== null) out.push({ name: known[1], level, word: said.slice(0, 14) });
  }
  return out;
}
// The names under 핵심 기술, read the way radar.technologies does on the PC: titles and numbers come before bold words.
function techOf(text) {
  const all = bare(section(text, '핵심 기술')).split('\n'), lead = /^\s*(?:#{3,4}\s|(?:[-*]\s+)?(?:\*\*)?\s*(?:\d+[.)]|[①-⑳])\s*\S)/, numbered = all.filter(l => lead.test(l)), out = [];
  for (const line of numbered.length ? all.filter(l => lead.test(l) || /^[-*]\s+[^*—]{2,40}\s—\s/.test(l)) : all) {
    const raw = /\*\*(.+?)\*\*/.exec(line)?.[1] ?? /^\s*(?:#{3,4}|[-*]|\d+[.)]|[①-⑳])\s*(.+)/.exec(line)?.[1] ?? '', name = plain(raw).replace(/^(?:\d+[.)]|[①-⑳])\s*/, '').split(/\s*[:：—–(]|\s-\s/)[0].trim();
    if (name.length > 1 && name.length <= 40 && !out.includes(name)) out.push(name);
  }
  return out.slice(0, 3);
}
const VERDICT = { 5: '바로 실험해 볼 만해요', 4: '작게 실험해 볼 만해요', 3: '여유가 있을 때 볼 만해요', 2: '지금은 넘어가도 괜찮아요', 1: '내 일과는 거리가 멀어요' };
// One analysis as a card, or null when its words hold too little for a picture. Every part may be missing: an older analysis
// has no repository table, and many say no time. A part that is not in the text is left out, never filled in.
export function cardOf(text) {
  const t = String(text || '').replace(/\r/g, '');
  if (!/^##\s*핵심 기술/m.test(t) || !/^##\s*한 줄 요약/m.test(t)) return null;
  const score = +(/관련도 점수\D{0,12}([1-5])\s*\/\s*5/.exec(t)?.[1] || 0) || null, plan = section(t, '실험 제안'), care = notes(section(t, '주의점')), drawn = [...figures(plan), ...figures(t)];
  const flow = drawn.find(v => v.type === 'flow' && v.items.length > 1 && v.items.length <= 9 && v.items.every(x => typeof x === 'string')), goal = figures(plan).find(v => v.type === 'kpi' && /성공|기준|목표/.test(v.title));
  const card = { guess: /자막 없이 분석함/.test(t.slice(0, 200)), score, verdict: VERDICT[score] || '', line: sentence(bare(section(t, '한 줄 요약')).trim(), 130),
    tech: techOf(t),
    flow: flow ? { title: plain(flow.title), items: flow.items.map(plain) } : null, time: timeOf(plan),
    cost: sentence(care.find(([k]) => /^비용/.test(k))?.[1] || '', 90), goal: goal ? goal.items.filter(x => Array.isArray(x) && x.length > 1).slice(0, 3).map(x => plain(x[0]) + ' ' + plain(x[1])) : [],
    fit: fitOf(t), care: care.filter(([k]) => !/^(비용|구분|항목|최종 판단)/.test(k)).slice(0, 3).map(([k, v]) => ({ name: k, text: sentence(v, 90) })) };
  return [card.score, card.flow, card.time, card.fit.length, card.care.length].filter(Boolean).length >= 2 ? card : null;
}

// ---- drawing -------------------------------------------------------------------------------------------------------
// A ball of light threads, NEO's own look. The glow is a second, soft circle: no gradient ids that two pictures could share.
function orb(x, y, r) {
  const g = shape('g', { class: 'orb' });
  for (const [far, dim] of [[1.42, .05], [1.24, .07], [1.08, .09]]) g.append(shape('circle', { class: 'glow', cx: x, cy: y, r: (r * far).toFixed(1), 'fill-opacity': dim }));
  for (let k = 0; k < 9; k++) g.append(shape('ellipse', { cx: x, cy: y, rx: (r * .94).toFixed(1), ry: (r * .4).toFixed(1), transform: `rotate(${k * 20} ${x} ${y})` }));
  return g;
}
const arc = (x, y, r, from, to) => { const p = a => [x + Math.cos(a) * r, y + Math.sin(a) * r].map(v => v.toFixed(2)).join(' '); return `M${p(from)}A${r} ${r} 0 ${to - from > Math.PI ? 1 : 0} 1 ${p(to)}`; };
const TOP = -Math.PI / 2, TURN = Math.PI * 2;
export function lines(name) {
  if (name.length <= 7) return [name];
  const cut = [...name].map((c, i) => c === ' ' ? i : c === '·' ? i + 1 : -1).filter(i => i > 0 && i < name.length).sort((a, b) => Math.abs(a - name.length / 2) - Math.abs(b - name.length / 2))[0];
  return cut ? [name.slice(0, cut).trim(), name.slice(cut).trim()] : [name];
}
const wideOf = t => [...t].reduce((n, c) => n + (/[ㄱ-힣]/.test(c) ? .92 : c === ' ' || c === '·' ? .3 : .6), 0);
// Where the balls stand: links pull, everything pushes, no ball or name covers another. The same record gives the same picture.
export function layout(topics, links, W, H, k, size) {
  const many = Math.min(1, 20 / Math.max(1, ...topics.map(t => t.videos)));             // as the record grows, the largest ball stays the same size
  const N = topics.map((t, i) => { const a = i * 2.399, q = Math.sqrt((i + .5) / topics.length), text = lines(t.name), r = (9 + Math.sqrt(t.videos * many) * 7.2) * k;
    return { ...t, text, r, x: W / 2 + Math.cos(a) * q * W * .42, y: H / 2 + Math.sin(a) * q * H * .42, hw: Math.max(r + 7, Math.max(...text.map(wideOf)) * size / 2 + 4), up: r + 7, dn: r + 9 + text.length * size * 1.22 }; });
  const apart = part => {
    for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
      const p = N[i], q = N[j], gap = 10 * k, ox = p.hw + q.hw + gap - Math.abs(p.x - q.x), oy = (p.y < q.y ? p.dn + q.up : q.dn + p.up) + gap - Math.abs(p.y - q.y);
      if (ox <= 0 || oy <= 0) continue;
      if (ox < oy) { const m = ox / 2 * part * (p.x < q.x ? -1 : 1); p.x += m; q.x -= m; } else { const m = oy / 2 * part * (p.y < q.y ? -1 : 1); p.y += m; q.y -= m; }
    }
    for (const p of N) { p.x = Math.min(W - p.hw - 1, Math.max(p.hw + 1, p.x)); p.y = Math.min(H - p.dn - 1, Math.max(p.up + 1, p.y)); }
  };
  for (let t = 0; t < 500; t++) {
    const c = 1 - t / 500;
    for (const [a, b, n] of links) { const p = N[a], q = N[b], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, f = (d - (p.r + q.r + 60 * k)) * .009 * Math.min(n, 4) * c / 1.6; p.x += dx / d * f; p.y += dy / d * f; q.x -= dx / d * f; q.y -= dy / d * f; }
    for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { const p = N[i], q = N[j], dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy + 1, d = Math.sqrt(d2), f = 5200 * k * k * c / d2; p.x -= dx / d * f * W / H; p.y -= dy / d * f; q.x += dx / d * f * W / H; q.y += dy / d * f; }
    apart(.5);
  }
  if (N.length > 2) {
    const [x0, x1, y0, y1] = [Math.min(...N.map(n => n.x - n.hw)), Math.max(...N.map(n => n.x + n.hw)), Math.min(...N.map(n => n.y - n.up)), Math.max(...N.map(n => n.y + n.dn))];
    for (const n of N) { n.x = (n.x - x0) / (x1 - x0) * W; n.y = (n.y - y0) / (y1 - y0) * H; }
  }
  for (let t = 0; t < 400; t++) apart(.5);
  return N;
}
const OFTEN = 5;                                                       // this many ranked repositories earn a technology its gold ring
export function mapOf(view) {
  const kept = view.topics.map((t, i) => [t, i]).filter(([t]) => t.videos).sort((a, b) => b[0].videos - a[0].videos).slice(0, 12), at = new Map(kept.map(([, i], n) => [i, n])), few = view.videos.n < 20;
  return { topics: kept.map(([t]) => t), links: view.links.filter(([a, b, n]) => at.has(a) && at.has(b) && (few || n > 1)).map(([a, b, n]) => [at.get(a), at.get(b), n]) };
}
function drawBalls(map, chosen, big, pick) {
  const [W, H, k, size] = big ? [640, 540, 1.05, 14.5] : [350, map.topics.length > 6 ? 500 : 360, .8, 13], N = layout(map.topics, map.links, W, H, k, size), svg = shape('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ins-map', role: 'group', 'aria-label': '기술 지도' });
  const near = new Set([chosen]);
  for (const [a, b] of map.links) { if (a === chosen) near.add(b); if (b === chosen) near.add(a); }
  for (const [a, b, n] of map.links) svg.append(shape('line', { class: 'tie' + (a === chosen || b === chosen ? ' on' : ''), x1: N[a].x.toFixed(1), y1: N[a].y.toFixed(1), x2: N[b].x.toFixed(1), y2: N[b].y.toFixed(1), 'stroke-width': Math.min(1 + (n - 1) * 1.1, 7).toFixed(1) }));
  N.forEach((n, i) => {
    const [x, y, r] = [n.x, n.y, n.r].map(v => +v.toFixed(1)), words = `${n.name}, 영상 ${n.videos}개` + (n.repos >= OFTEN ? `, GitHub 순위 저장소 ${n.repos}개` : ''), g = shape('g', { class: 'ball' + (near.has(i) ? '' : ' dim') + (i === chosen ? ' on' : ''), role: 'button', tabindex: 0, 'aria-pressed': i === chosen, 'aria-label': words });
    g.append(shape('circle', { class: 'back', cx: x, cy: y, r: r + 1 }), orb(x, y, r), shape('circle', { class: 'guess', cx: x, cy: y, r }));
    const part = n.videos ? n.sure / n.videos : 0;                     // the solid part of the rim: analyses made from the video's own words
    if (part >= 1) g.append(shape('circle', { class: 'back rim', cx: x, cy: y, r }), shape('circle', { class: 'sure', cx: x, cy: y, r }));
    else if (part > 0) g.append(shape('path', { class: 'sure', d: arc(x, y, r, TOP, TOP + TURN * part) }));
    if (n.repos >= OFTEN) g.append(shape('circle', { class: 'gold', cx: x, cy: y, r: r + 5 }));
    g.append(shape('circle', { class: 'back', cx: x, cy: y, r: size * .98, 'fill-opacity': .8 }), shape('text', { class: 'n', x, y: (y + size * .42).toFixed(1), 'text-anchor': 'middle', 'font-size': (size * 1.18).toFixed(1) }, n.videos));
    n.text.forEach((l, m) => g.append(shape('text', { class: 'name', x, y: (y + r + 7 + size * (1 + m * 1.2)).toFixed(1), 'text-anchor': 'middle', 'font-size': size }, l)));
    g.onclick = () => pick(i);
    g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(i, true); } };
    svg.append(g);
  });
  return svg;
}
function key(some) {
  const mark = (words, ...parts) => { const v = shape('svg', { viewBox: '0 0 22 22', 'aria-hidden': 'true' }); v.append(...parts); return node('li', {}, v, words); }, c = cls => shape('circle', { class: cls, cx: 11, cy: 11, r: 9 });
  return node('ul', { class: 'ins-key' }, some.guess ? mark('점선은 추정', c('guess')) : null, some.sure ? mark('실선은 자막으로 확인', c('sure')) : null, some.gold ? mark('GitHub 순위에도 많음', c('gold')) : null, some.tie ? mark('같은 영상에 함께 나옴', shape('line', { class: 'tie on', x1: 2, y1: 11, x2: 20, y2: 11, 'stroke-width': 3 })) : null);
}
export function pips(score) {
  return score ? node('span', { class: 'ins-pips', role: 'img', 'aria-label': `관련도 5점 중 ${score}점` }, [1, 2, 3, 4, 5].map(i => node('i', i <= score ? { class: 'on' } : {}))) : null;
}
function videoList(items, act) {
  return node('ul', { class: 'ins-list' }, items.map(v => {
    const open = act.read && (v.job || v.file) ? node('button', { type: 'button', class: 'ins-link', 'aria-label': v.title + ' 분석 읽기' }, '분석 읽기') : null;
    if (open) open.onclick = () => act.read(v);
    return node('li', {}, node('b', {}, v.title), node('small', {}, [v.channel, v.sure ? '' : '추정'].filter(Boolean).join(', '), pips(v.score)), open);
  }));
}
const guessLine = v => v.sure >= v.n ? null : node('p', { class: 'ins-guess' }, v.sure ? `${v.n}개 중 ${v.n - v.sure}개는 제목과 웹 검색으로 한 추정이에요` : `${v.n}개 모두 제목과 웹 검색으로 한 추정이에요`);
const quiet = t => node('p', { class: 'ins-dim' }, t);

// `at` remembers the chosen technology by name, so a refresh keeps it.
const at = { name: '' };
export function drawInsight(host, data, act = {}) {
  const view = insightView(data), big = act.here === 'pc';
  host.classList.add('ins'); host.classList.toggle('ins-pc', big);
  if (!view) { host.replaceChildren(quiet('아직 그릴 자료가 없어요.')); return; }
  const map = mapOf(view), left = node('div'), right = node('div', { class: 'ins-side' });
  if (map.topics.length < 2) {
    host.replaceChildren(node('h2', { class: 'ins-title' }, '지도를 그릴 분석을 모으고 있어요'), quiet(view.videos.n ? `분석한 영상 ${view.videos.n}개로는 아직 기술을 견주기 어려워요. 두 가지 넘게 나오면 여기에 지도가 생겨요.` : '네오가 영상을 분석하기 시작하면 여기에 지도가 생겨요.'), comparison(view, big));
    return;
  }
  const top = map.topics.filter(t => t.videos === map.topics[0].videos).map(t => t.name), draw = (chosen, focus) => {
    const i = Math.max(0, chosen), t = map.topics[i], tied = map.links.filter(l => l[0] === i || l[1] === i).sort((a, b) => b[2] - a[2]).map(l => map.topics[l[0] === i ? l[1] : l[0]].name);
    at.name = t.name;
    left.replaceChildren(drawBalls(map, i, big, (n, keys) => draw(n, keys)), key({ guess: view.videos.sure < view.videos.n, sure: view.videos.sure > 0, gold: map.topics.some(x => x.repos >= OFTEN), tie: map.links.length > 0 }), ...[guessLine(view.videos)].filter(Boolean));
    const stat = (n, words) => node('div', {}, node('b', {}, n), node('small', {}, words));
    right.replaceChildren(node('h3', {}, t.name), node('div', { class: 'ins-stats' }, stat(t.videos + '개', '다룬 영상'), stat(view.repos.n ? t.repos + '개' : '없음', view.repos.n ? 'GitHub 순위 저장소' : 'GitHub 순위 자료'), stat(t.score === null ? '없음' : t.score + '점', '관련도 평균 (5점 만점)')),
      ...(tied.length ? [node('h4', {}, '함께 나온 기술'), node('div', { class: 'ins-chips' }, tied.slice(0, 5).map(n => { const b = node('button', { type: 'button' }, n); b.onclick = () => draw(map.topics.findIndex(x => x.name === n)); return b; }))] : []),
      node('h4', {}, '관련도가 높은 영상부터'), videoList(t.items.slice(0, 3), act), ...(t.names.length ? [node('h4', {}, 'GitHub 순위 저장소'), node('p', { class: 'ins-names' }, t.names.join(', '))] : []));
    if (focus) left.querySelector('.ball.on')?.focus();
  };
  const first = map.topics.findIndex(t => t.name === at.name);
  draw(first < 0 ? 0 : first);
  host.replaceChildren(node('h2', { class: 'ins-title' }, top.length > 2 ? '여러 기술이 고르게 나오고 있어요' : `요즘 영상에는 ${top.join(', ')} 이야기가 가장 많아요`),
    quiet(`분석한 영상 ${view.videos.n}개 중 기술을 알아본 ${view.videos.grouped}개를 모았어요. 숫자는 영상 수예요. 동그라미를 누르면 자세히 나와요.`), node('div', { class: 'ins-two' }, left, right), comparison(view, big));
}
function comparison(view, big) {
  const c = compare(view), box = node('section', { class: 'ins-pair', 'aria-label': '유튜브와 GitHub 비교' });
  if (!c.ready) { box.append(node('h2', { class: 'ins-title' }, '유튜브와 GitHub 비교'), quiet(`분석한 영상과 GitHub 순위 저장소가 ${LEAST}개씩 모이면 비교해 드려요. 지금은 영상 ${view.videos.n}개, 저장소 ${view.repos.n}개예요.`)); return box; }
  const most = Math.max(...[...c.both, ...c.video, ...c.github].flatMap(r => [r.a, r.b]), 1), half = (cls, v) => { const d = node('div', { class: cls }, wide(node('i', { 'aria-hidden': 'true' }), (v / most).toFixed(3)), node('span', {}, v + '%')); return d; };
  const group = (title, words, rows) => rows.length ? node('div', { class: 'ins-group' }, node('h3', {}, title), quiet(words), node('ul', {}, rows.map(r => node('li', { 'aria-label': `${r.name}, 유튜브 ${r.a}%, GitHub ${r.b}%` }, half('yt', r.a), node('b', {}, lines(r.name).flatMap((l, i) => i ? [node('br'), l] : [l])), half('gh', r.b))))) : null;
  const side = (cls, name, words) => node('li', { class: cls }, node('b', {}, name), node('small', {}, words));
  const [, mon, day] = /^\d+-(\d+)-(\d+)$/.exec(view.repos.day) || [];
  box.append(node('h2', { class: 'ins-title' }, c.both.length ? `유튜브와 GitHub에 모두 많은 기술은 ${c.both.length}가지예요` : '유튜브와 GitHub에 모두 많은 기술은 아직 없어요'),
    node('ul', { class: 'ins-sides' }, side('yt', '유튜브', `분석한 영상 ${view.videos.n}개 중`), side('gh', 'GitHub', `순위 저장소 ${view.repos.n}개 중`)),
    ...[group('두 곳에 모두 많아요', '영상에서도, GitHub 순위에서도 자주 나와요.', c.both), group('유튜브에서 더 많이 나와요', 'GitHub 순위에서는 드물어요.', c.video), group('GitHub에서 더 많이 나와요', '영상에서는 드물어요.', c.github)].filter(Boolean),
    quiet(`GitHub 쪽은 ${mon ? `${+mon}월 ${+day}일 순위예요. ` : ''}두 쪽 모두 제목과 소개 글의 낱말로 세어서 어림이에요.${view.videos.sure < view.videos.n ? ' 유튜브 쪽에는 추정이 섞여 있어요.' : ''}`));
  return box;
}

const ICON = { clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3.2 2', coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8 9l2 6 2-5 2 5 2-6M7 12h10', flag: 'M6 21V4h11l-2.4 4L17 12H6', warn: 'M12 4 2.8 20h18.4zM12 10v4.5M12 17.3h.01' };
const fact = (icon, name, text, cls) => { const v = shape('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); v.append(shape('path', { d: ICON[icon] })); return node('li', { class: cls }, v, node('span', {}, node('b', {}, name), text ? node('small', {}, text) : null)); };
function dial(score) {
  const svg = shape('svg', { viewBox: '0 0 240 240', class: 'ins-dial', role: 'img', 'aria-label': `관련도 5점 중 ${score}점` }), C = 120;
  svg.append(orb(C, C, 66));
  for (let i = 0; i < 5; i++) svg.append(shape('path', { class: i < score ? 'on' : 'off', d: arc(C, C, 98, TOP + (i * 72 + 4) * Math.PI / 180, TOP + ((i + 1) * 72 - 4) * Math.PI / 180) }));
  svg.append(shape('circle', { class: 'back', cx: C, cy: C, r: 37, 'fill-opacity': .84 }), shape('text', { class: 'n', x: C, y: C + 9, 'text-anchor': 'middle', 'font-size': 34 }, score), shape('text', { class: 'of', x: C, y: C + 26, 'text-anchor': 'middle', 'font-size': 12 }, '5점 만점'));
  return svg;
}
// Draws the card into `host`, or empties it when the text holds too little. Answers whether there is a card.
export function drawCard(host, text, { here = 'phone' } = {}) {
  const c = cardOf(text);
  if (!c) { host.replaceChildren(); host.hidden = true; return false; }
  host.hidden = false; host.classList.add('ins', 'ins-card'); host.classList.toggle('ins-pc', here === 'pc');
  const part = (title, ...kids) => node('section', {}, node('h3', {}, title), ...kids), facts = [c.time && fact('clock', c.time.value, c.time.note), c.cost && fact('coin', '비용', c.cost), c.goal.length && fact('flag', '목표', c.goal.join(', ') + '. 아직 재 보지 않은 값이에요.')].filter(Boolean);
  host.replaceChildren(...[
    c.guess ? node('p', { class: 'ins-guess' }, '추정이에요. 영상 자막을 읽지 못했어요') : null,
    node('div', { class: 'ins-top' }, c.score ? node('figure', {}, dial(c.score), node('figcaption', {}, c.verdict)) : null, node('div', {}, c.line ? node('p', { class: 'ins-line' }, c.line) : null, c.tech.length ? node('div', { class: 'ins-chips' }, c.tech.map(t => node('span', {}, t))) : null)),
    c.flow ? part(c.flow.title, wide(node('ol', { class: 'ins-flow' }, c.flow.items.map(t => node('li', {}, t))), c.flow.items.length > 5 ? Math.ceil(c.flow.items.length / 2) : c.flow.items.length)) : null,
    node('div', { class: 'ins-cols' }, facts.length ? part('실험한다면', node('ul', { class: 'ins-facts' }, facts)) : null,
      c.fit.length ? part('내 저장소와 맞는 정도', node('ul', { class: 'ins-fit' }, c.fit.map(f => node('li', {}, node('span', {}, f.name), node('em', {}, f.word), node('i', { 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map(i => node('u', i <= f.level ? { class: 'on' } : {}))))))) : null,
      c.care.length ? part('조심할 점', node('ul', { class: 'ins-facts' }, c.care.map(x => fact('warn', x.name, x.text, 'warn')))) : null)].filter(Boolean));
  return true;
}
