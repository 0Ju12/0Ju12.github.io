import * as T from 'three';
const $ = s => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, tall = () => innerWidth <= 820, lite = innerWidth <= 820 || (navigator.deviceMemory || 8) <= 4;
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t), RAD = Math.PI / 180, KR = [127.8, 36.2];

/* 보는 자리. lon·lat 위에서 t만큼 눕혀 d 거리에서 본다. m=휴대폰 거리, kr=한국 확대판(x·y는 판 위 자리) */
const VIEW = {
  home: { lon: 95, lat: 20, r: 0, t: 0, d: 4.7, m: 8.3 }, me: { lon: 20, lat: 16, r: 0, t: 0, d: 4.7, m: 8.3 },
  jeonju: { kr: 1, at: 'jeonju', dx: .14, dy: .06, t: 50, d: 1.5, m: 2.1 }, fire: { kr: 1, at: 'gunwi', dx: .1, dy: .2, t: 44, d: 1.6, m: 2.5 }, pohang: { kr: 1, at: 'pohang', dx: -.05, dy: .05, t: 52, d: 1.3, m: 1.9 }, ssafy: { kr: 1, x: -.12, y: .02, t: 36, d: 2.3, m: 4.1 },
  ccs: { lon: 3.5, lat: 57.5, r: 1.02, t: 50, d: 1.35, m: 1.9 }, forge: { lon: -112.7, lat: 38.5, r: 1.06, t: 56, d: 1.15, m: 1.7 }, calgary: { lon: -113.8, lat: 51, r: 1.06, t: 56, d: 1.25, m: 1.8 }, ghasha: { lon: 53, lat: 25.5, r: 1.07, t: 58, d: 1.15, m: 1.7 },
  now: { lon: 136, lat: 36, r: 1, t: 34, d: 2.2, m: 3.1 },
};
/* 모형을 세우는 자리: 이름, 경도, 위도, 크기, 돌린 각도 */
const LAND = [['geo', -112.9, 38.5, .125, 15], ['campus', -112.6, 50.3, .13, 12], ['camp', -118.2, 52.2, .07, -20], ['tank', -110.5, 56, .065, 0], ['pump', -103.7, 49.6, .06, 30], ['pump', 45.5, 24.8, .06, -20], ['lng', 50.4, 23.6, .055, 0], ['towers', 56, 22.4, .075, 10], ['tank', 117.2, -22.3, .07, 0], ['tank', 140.2, -28.1, .065, 40]];
const SEA = [['rig', 53.4, 26.6, .115, -14], ['platform', 1.9, 58.4, .12, 18], ['ship', 5.2, 62.8, .075, 160], ['ship', 2.6, 53.6, .07, 30], ['platform', 148, -40, .075, 0], ['ship', -40, 38, .08, 10], ['ship', -145, 30, .08, 170], ['ship', 75, -15, .08, 60], ['ship', -20, -20, .08, 100], ['ship', 160, 20, .08, 20]];

/* ── 받기 ── */
const bar = $('#load i'); let got = 0; const TOTAL = lite ? .75e6 : .85e6;
async function grab(u) { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); const rd = r.body.getReader(), ch = []; for (;;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); got += value.length; bar.style.width = Math.min(97, 3 + got / TOTAL * 94) + '%'; } return new Blob(ch); }
const json = u => grab(u).then(b => b.text()).then(JSON.parse), bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const bmp = async (u, o) => createImageBitmap(await grab(u), o);

/* ── 글 ── */
let D, at = 'home', back = null; const stop = i => D.stops.find(s => s.id === i);
const metrics = (a, n) => { const d = el('dl', 'm'); for (const m of a.slice(0, n)) { const v = el('div'); v.append(el('dt', '', m.v), el('dd', '', m.k)); d.append(v); } return d; };
function row(it) { const li = el('li'), box = it.spot ? el('button') : it.url ? el('a') : li; if (it.url) box.href = it.url; if (it.spot) box.onclick = () => { close(); go(it.spot); }; if (box !== li) li.append(box); box.append(el('b', '', it.name)); if (it.text) box.append(el('span', '', it.text)); return li; }
const list = a => { const u = el('ul'); u.append(...a.map(row)); return u; };
function open(e) {
  back = document.activeElement; const b = $('#body'); b.replaceChildren(); const h = el('h2', '', e.title); h.id = 'pt'; b.append(el('p', 'when', e.when), h); if (e.lead || e.line) b.append(el('p', '', e.lead || e.line)); if (e.metrics?.length) b.append(metrics(e.metrics, 9));
  if (e.img) { const f = el('figure'), i = el('img'); i.src = e.img; i.alt = e.cap; f.append(i, el('figcaption', '', e.cap)); b.append(f); }
  if (e.rows?.length) b.append(el('h3', '', '프로젝트'), list(e.rows)); for (const g of e.groups || []) if (g.items.length) b.append(el('h3', '', g.h), list(g.items));
  if (e.links?.length) { const l = el('div', 'lk'); for (const k of e.links) { const a = el('a', 'b', k.label); a.href = k.url; l.append(a); } b.append(l); }
  $('#sheet').classList.add('on'); b.scrollTop = 0; b.focus({ preventScroll: true });
}
const isOpen = () => $('#sheet').classList.contains('on');
function close() { $('#sheet').classList.remove('on'); back?.focus?.({ preventScroll: true }); }
$('#x').onclick = close; $('#veil').onclick = close;
addEventListener('keydown', e => {
  if (!isOpen()) { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k && D) step(k); if (e.key === 'Escape') { if (at !== 'home') go('home'); else if (parent !== window) parent.postMessage('close-globe', location.origin); } return; }
  if (e.key === 'Escape') close(); if (e.key === 'Tab') { const f = [...$('#panel').querySelectorAll('button,a[href]')], a = document.activeElement; if (e.shiftKey && (a === f[0] || a === $('#body'))) { f.at(-1).focus(); e.preventDefault(); } else if (!e.shiftKey && a === f.at(-1)) { f[0].focus(); e.preventDefault(); } }
});
const order = () => ['home', ...D.stops.map(s => s.id)];
function step(k) { const o = order(), i = o.indexOf(at); go(o[clamp((i < 0 ? 0 : i) + k, 0, o.length - 1)]); }
function show(i) {
  const c = $('#card'), s = stop(i), p = !s && D.spots.find(x => x.id === i); $('.hero').classList.toggle('off', i !== 'home'); c.classList.toggle('off', i === 'home'); c.replaceChildren(); c.scrollTop = 0;
  const act = el('div', 'act');
  if (s) { c.append(el('p', 'when', s.when), el('h2', '', s.title), el('p', 'place', s.place), el('p', 'line', s.line)); if (s.metrics?.length) c.append(metrics(s.metrics, 3)); const b = el('button', 'more', '자세히 보기'); b.onclick = () => open(s); act.append(b); const n = D.stops[D.stops.indexOf(s) + 1], q = el('button', 'next', n ? '다음: ' + n.nav : '지구 전체 보기'); q.onclick = () => go(n ? n.id : 'home'); act.append(q); }
  else if (p) { c.append(el('p', 'when', p.when), el('h2', '', p.name), el('p', 'line', p.text)); if (p.url) { const a = el('a', 'more', '자세한 과정'); a.href = p.url; act.append(a); } const q = el('button', 'next', '지구 전체 보기'); q.onclick = () => go('home'); act.append(q); }
  c.append(act);
  [...$('#gauge').children].forEach((b, k) => { const on = order()[k] === i; b.classList.toggle('on', on); b.setAttribute('aria-current', on); if (on && $('#gauge').scrollTo) $('#gauge').scrollTo({ left: b.offsetLeft - ($('#gauge').clientWidth - b.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' }); });
}

/* ── 장면 ── */
const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .02, 40); let gl, W = 1, H = 1, M, hgt; const live = [];
const dir = (lo, la) => new T.Vector3(Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD), Math.cos(la * RAD) * Math.cos(lo * RAD));
const frameAt = (lo, la) => { const n = dir(lo, la), e = new T.Vector3(Math.cos(lo * RAD), 0, -Math.sin(lo * RAD)); return { n, e, u: n.clone().cross(e) }; };   // 위, 동, 북
const tall01 = (lo, la) => { const x = Math.floor(((lo + 180) / 360 % 1 + 1) % 1 * 720), y = clamp(Math.floor((90 - la) / 180 * 360), 0, 359); return hgt[y * 720 + x] / 255 * .09; };
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, LUT = Float32Array.from({ length: 256 }, (_, i) => lin(i / 255));
const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), geos = {};
function geo(n) {
  if (geos[n]) return geos[n]; const g = M.m[n], G = new T.BufferGeometry(), p = new Int16Array(bytes(g.p)), N = new Int8Array(bytes(g.n)), c = new Uint8Array(bytes(g.c));
  G.setAttribute('position', new T.BufferAttribute(Float32Array.from(p, v => v / g.s), 3)); G.setAttribute('normal', new T.BufferAttribute(Float32Array.from(N, v => v / 120), 3)); G.setAttribute('color', new T.BufferAttribute(Float32Array.from(c, v => LUT[v]), 3)); G.setIndex(new T.BufferAttribute(g.w === 2 ? new Uint16Array(bytes(g.i)) : new Uint32Array(bytes(g.i)), 1)); return geos[n] = G;
}
const mesh = (n, parent = scene) => { const m = new T.Mesh(geo(n), mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
function stand(m, lo, la, s, rot = 0, h = 0) { const f = frameAt(lo, la), q = new T.Matrix4().makeBasis(f.e, f.u, f.n); m.quaternion.setFromRotationMatrix(q).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), rot * RAD)); m.position.copy(f.n).multiplyScalar(1 + h); m.scale.setScalar(s); return m; }
function earth(map) {
  const X = 720, Y = 360, P = new Float32Array((X + 1) * (Y + 1) * 3), U = new Float32Array((X + 1) * (Y + 1) * 2), I = new Uint32Array(X * Y * 6); let k = 0;
  const S = (x, y) => hgt[clamp(y, 0, 359) * 720 + (x + 720) % 720] / 255 * .09;
  for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) { const q = j * (X + 1) + i, h = (S(i, j) + S(i - 1, j) + S(i, j - 1) + S(i - 1, j - 1)) / 4, n = dir(i / X * 360 - 180, 90 - j / Y * 180); P.set([n.x * (1 + h), n.y * (1 + h), n.z * (1 + h)], q * 3); U[q * 2] = i / X; U[q * 2 + 1] = 1 - j / Y; }
  for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const a = j * (X + 1) + i, b = a + X + 1; I.set([a, b, a + 1, b, b + 1, a + 1], k); k += 6; }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('uv', new T.BufferAttribute(U, 2)); G.setIndex(new T.BufferAttribute(I, 1)); G.computeVertexNormals();
  const N = G.attributes.normal; for (let j = 0; j <= Y; j++) { const a = j * (X + 1), b = a + X; const v = new T.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  const m = new T.Mesh(G, new T.MeshLambertMaterial({ map })); m.receiveShadow = true; m.castShadow = true; scene.add(m);
}
let tile, cone, plane, sun, quake, sign; const TS = .42, LIFT = 1.2, kf = frameAt(...KR);
function build3d(scatter) {
  scene.add(new T.HemisphereLight('#e8f1ff', '#4a6070', 1.35)); sun = new T.DirectionalLight('#fff0d2', 2.5); sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .004; sun.shadow.radius = 3; scene.add(sun, sun.target);
  for (const [n, lo, la, s, r] of LAND) stand(mesh(n), lo, la, s, r, tall01(lo, la) - .002);
  for (const [i, [n, lo, la, s, r]] of SEA.entries()) { const m = stand(mesh(n), lo, la, s, r, .004); if (n === 'ship') live.push(t => stand(m, lo, la, s, r + Math.sin(t * .3 + i) * 3, .004 + Math.sin(t * 1.3 + i) * .0015)); }
  const by = {}; for (const q of scatter) (by[q[0]] ??= []).push(q); const o = new T.Object3D();
  for (const [n, a] of Object.entries(by)) { const im = new T.InstancedMesh(geo(n), mat, a.length); a.forEach(([, lo, la, s], i) => { stand(o, lo, la, s, i * 77 % 360, tall01(lo, la) - .003); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); }
  // 구름
  const cg = new T.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: .12 });
  for (let i = 0; i < 13; i++) { const m = new T.Mesh(geo('cloud'), cg), lo = i * 83 % 360, la = (i * 47 % 96) - 46, s = .085 + i % 4 * .02; m.castShadow = true; scene.add(m); live.push((t, v) => { stand(m, lo + t * (.5 + i % 3 * .15), la, s * clamp((v.d - 1.7) / .9, 0, 1) + 1e-5, 20, .17 + i % 3 * .03); m.visible = v.d > 1.72; }); }
  // 한국 확대판
  tile = new T.Group(); scene.add(tile); mesh('korea', tile); const put = (n, k, s, r = 0, dx = 0, dy = 0) => { const m = mesh(n, tile), p = M.kp[k]; m.position.set(p[0] + dx, p[1] + dy, p[2] - .004); m.scale.setScalar(s); m.rotation.z = r * RAD; };
  put('gate', 'jeonju', .2, 8); put('steel', 'pohang', .21, -14, -.02, .01); for (const k of ['gangneung', 'uljin', 'gunwi', 'miryang']) put('fire', k, .15, 0, -.02, 0);
  cone = new T.Mesh(new T.CylinderGeometry(1.08 * TS, .035, 1, 64, 1, true), new T.MeshBasicMaterial({ color: '#fffaf0', transparent: true, opacity: .24, side: T.DoubleSide, depthWrite: false })); scene.add(cone);
  const cv = document.createElement('canvas'); cv.width = 720; cv.height = 484; const cx = cv.getContext('2d'); cx.fillStyle = '#fffaf0'; cx.fillRect(0, 0, 720, 484); const ct = new T.CanvasTexture(cv); ct.colorSpace = T.SRGBColorSpace; ct.anisotropy = 8;
  sign = new T.Group(); const face = new T.Mesh(new T.PlaneGeometry(.62, .417), new T.MeshBasicMaterial({ map: ct })), wood = new T.MeshLambertMaterial({ color: '#b9875a' }), bx = (a, b, c, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(a, b, c), wood); m.position.set(x, y, z); m.castShadow = true; sign.add(m); }; face.rotation.x = Math.PI / 2; face.position.set(0, -.016, .36); sign.add(face); bx(.67, .026, .465, 0, 0, .36); bx(.03, .03, .2, -.22, .012, .08); bx(.03, .03, .2, .22, .012, .08); sign.position.set(-.56, .12, 0); sign.rotation.z = -.12; tile.add(sign);
  const im = new Image; im.onload = () => { const k = Math.min(700 / im.width, 464 / im.height); cx.drawImage(im, 360 - im.width * k / 2, 242 - im.height * k / 2, im.width * k, im.height * k); ct.needsUpdate = true; }; im.src = '../control/scr/ssafy.webp';
  // 지진: 규모가 클수록 크고 붉다
  quake = new T.InstancedMesh(new T.SphereGeometry(1, 10, 6, 0, 6.2832, 0, 1.5708), new T.MeshLambertMaterial(), D.quakes.length); quake.frustumCulled = false; const a = new T.Color('#ffd25e'), b = new T.Color('#d8321f'), c = new T.Color; D.quakes.forEach((q, i) => quake.setColorAt(i, c.copy(a).lerp(b, clamp((q[2] - 4.3) / 2, 0, 1)))); scene.add(quake); let last = -1;
  live.push((t, v) => { quake.visible = v.q > .01; if (v.q === last || !quake.visible) return; last = v.q; D.quakes.forEach(([lo, la, m], i) => { const g = ease(clamp(v.q * 2.2 - i / D.quakes.length * 1.2, 0, 1)), f = dir(lo, la); o.position.copy(f).multiplyScalar(1 + tall01(lo, la)); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), f); o.scale.setScalar((.0022 + Math.max(0, m - 4) ** 1.5 * .0042) * g + 1e-6); o.updateMatrix(); quake.setMatrixAt(i, o.matrix); }); quake.instanceMatrix.needsUpdate = true; });
  // 김
  const pc = document.createElement('canvas'); pc.width = pc.height = 64; const px = pc.getContext('2d'), gr = px.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); px.fillStyle = gr; px.fillRect(0, 0, 64, 64); const puff = new T.CanvasTexture(pc), gf = frameAt(-112.9, 38.5), gh = 1 + tall01(-112.9, 38.5);
  for (let i = 0; i < 14; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: puff, transparent: true, depthWrite: false })); scene.add(s); live.push(t => { const k = (t * .16 + i / 14 * 2) % 1, x = (i % 2 ? .54 : .30) * .125 + k * .02; s.position.copy(gf.n).multiplyScalar(gh + .045 + k * .1).addScaledVector(gf.e, x).addScaledVector(gf.u, .012 + x * .25); s.scale.setScalar(.018 + k * .045); s.material.opacity = .75 * (1 - k) * Math.min(1, k * 6); }); }
  plane = mesh('plane');
  const air = new T.Mesh(new T.SphereGeometry(1.075, 64, 48), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, vertexShader: 'varying vec3 n;varying vec3 p;void main(){n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=normalize(q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 n;varying vec3 p;void main(){float f=clamp(dot(n,p),0.,1.);gl_FragColor=vec4(.55,.78,1.,.5*smoothstep(.0,.42,f));}' })); scene.add(air);
}

/* ── 카메라 ── */
let cur, from, to, k = 1, dur = 1, spin = { x: 0, y: 0, vx: 0, vy: 0 }, zk = 0;
function view(i) {
  let v = VIEW[i]; if (!v) { const s = D.spots.find(x => x.id === i); v = s.kr ? { kr: 1, at: i, t: 50, d: 1.2, m: 1.8 } : { lon: s.lon, lat: s.lat, r: 1.03, t: 48, d: 1.35, m: 1.9 }; }
  const o = { lon: 0, lat: 0, r: 1, t: 0, x: 0, y: 0, k: 0, q: 0, globe: 0, ...v }; o.d = tall() ? v.m * clamp(.5 / (innerWidth / innerHeight), .85, 1.2) : v.d * Math.max(1, 1.5 / (innerWidth / innerHeight));
  if (v.kr) { const p = v.at ? M.kp[v.at] : [v.x, v.y, 0]; o.lon = KR[0]; o.lat = KR[1]; o.r = LIFT + .05; o.x = (p[0] + (v.dx || 0)) * TS; o.y = (p[1] + (v.dy || 0)) * TS; o.k = 1; } if (i === 'now') o.q = 1; if (o.r === 0) o.globe = 1; return o;
}
const wrap = a => ((a + 180) % 360 + 360) % 360 - 180;
function now() { return { ...cur, lon: cur.lon + spin.x, lat: clamp(cur.lat + spin.y, -75, 80) }; }
function go(i) {
  if (!stop(i) && i !== 'home' && !D.spots.some(s => s.id === i)) return; if (i === 'me' || i === 'home') { if (at === i && k >= 1) return; }
  from = cur ? now() : null; if (from && !cur.globe) { from.lon = cur.lon; from.lat = cur.lat; from.a = spin.x; } to = view(i); if (cur && to.globe) { to.lon = from.lon - 25; } spin = { x: 0, y: 0, vx: 0, vy: 0 }; at = i; show(i);
  if (!from || calm) { cur = { ...to, a: 0 }; k = 1; } else { const d = dir(from.lon, from.lat).angleTo(dir(to.lon, to.lat)); from.hop = d * (Math.min(from.d, to.d) < 3 ? .95 : .2); k = 0; dur = 1.5 + d * .75; } wake();
}
function blend(t) {
  const e = ease(t), o = {}; for (const n of ['lat', 'r', 't', 'd', 'x', 'y', 'q', 'globe']) o[n] = mix(from[n], to[n], e); o.lon = from.lon + wrap(to.lon - from.lon) * e; o.d += Math.sin(Math.PI * e) * from.hop; o.a = mix(from.a || 0, 0, e);
  o.k = from.k && to.k ? 1 : to.k ? ease(clamp((t - .55) / .45, 0, 1)) : from.k ? ease(clamp(1 - t / .4, 0, 1)) : 0; return o;
}
const F = new T.Vector3, tmp = new T.Vector3, Z = new T.Vector3(0, 0, 1);
function aim(v, t) {
  const f = frameAt(v.lon, v.lat); F.copy(f.n).multiplyScalar(v.r).addScaledVector(f.e, v.x).addScaledVector(f.u, v.y); const s = v.t * RAD, a = ((v.a || 0) + (calm || v.globe > .5 ? 0 : Math.sin(t * .3) * 4)) * RAD, back = f.u.clone().multiplyScalar(-Math.cos(a)).addScaledVector(f.e, Math.sin(a));
  cam.position.copy(F).addScaledVector(f.n, Math.cos(s) * v.d).addScaledVector(back, Math.sin(s) * v.d); cam.up.copy(f.n).multiplyScalar(Math.sin(s)).addScaledVector(back, -Math.cos(s)); cam.lookAt(F);
  const m = tall(), g = v.globe; cam.setViewOffset(W, H, m ? 0 : -W * mix(.17, .19, g), m ? H * mix(.23, at === 'home' ? -.13 : .19, g) : 0, W, H); cam.near = Math.max(.02, v.d * .1); cam.far = v.d + 4; cam.updateProjectionMatrix();
  const R = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), Up = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), Bk = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 2), b = clamp(v.d * .34, .42, 1.3);
  const L = v.globe > .5 ? tmp.copy(R).multiplyScalar(-.75).addScaledVector(Up, .8).addScaledVector(Bk, .95) : tmp.copy(R).multiplyScalar(-.75).addScaledVector(f.n, 1.15).addScaledVector(back, .35); L.normalize();
  sun.target.position.copy(F); sun.position.copy(F).addScaledVector(L, 3); const c = sun.shadow.camera; if (Math.abs(c.right - b) > .01) { c.left = c.bottom = -b; c.right = c.top = b; c.near = .5; c.far = 6; c.updateProjectionMatrix(); }
  return f;
}
function props(v, t, f) {
  tile.visible = cone.visible = v.k > .001; if (tile.visible) { const h = mix(1.03, LIFT, v.k); tile.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(kf.e, kf.u, kf.n)); tile.position.copy(kf.n).multiplyScalar(h); tile.scale.setScalar(TS * v.k + 1e-4); sign.visible = at === 'ssafy'; const y = h - 1.01; cone.scale.set(v.k, y, v.k); cone.position.copy(kf.n).multiplyScalar(1.01 + y / 2 - .03 * v.k); cone.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), kf.n); }
  const a = t * (v.globe > .5 ? .16 : .42), rad = v.globe > .5 ? 1.3 : Math.min(.3, v.d * .2), P = plane.position; let fwd;
  if (v.globe > .5) { P.set(Math.cos(a) * rad, .35 * Math.sin(a) * rad, -Math.sin(a) * rad); fwd = new T.Vector3(-Math.sin(a), .35 * Math.cos(a), -Math.cos(a)).normalize(); const up = P.clone().normalize(), sd = up.clone().cross(fwd).normalize(); plane.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(fwd, sd, fwd.clone().cross(sd))); plane.scale.setScalar(.2); }
  else { P.copy(F).addScaledVector(f.n, v.k > .5 ? .24 : .23).addScaledVector(f.e, Math.cos(a) * rad).addScaledVector(f.u, Math.sin(a) * rad); fwd = f.e.clone().multiplyScalar(-Math.sin(a)).addScaledVector(f.u, Math.cos(a)); const sd = f.n.clone().cross(fwd).addScaledVector(f.n, -.35).normalize(); plane.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(fwd, sd, fwd.clone().cross(sd))); plane.scale.setScalar(.085); }
}
/* ── 이름표 ── */
const pins = [];
function pin(kind, name, id, pos, n) { const e = el(kind === 'tag' ? 'span' : 'button', 'pin off' + (kind === 'dot' ? ' dot' : kind === 'tag' ? ' tag' : '')); if (kind === 'dot') { e.append(el('i')); e.title = name; e.setAttribute('aria-label', name); } else e.append(el('b', '', name)); if (id) e.onclick = () => go(id); $('#pins').append(e); pins.push({ e, kind, pos, n, name }); }
function buildPins() {
  const main = { calgary: 'calgary', forge: 'forge', ghasha: 'ghasha', sleipner: 'ccs' }, P = (lo, la, h) => dir(lo, la).multiplyScalar(1 + tall01(lo, la) + h);
  for (const s of D.spots) if (!s.kr) main[s.id] ? pin('chip', stop(main[s.id]).nav, main[s.id], P(s.lon, s.lat, .13), dir(s.lon, s.lat)) : pin('dot', s.name, s.id, P(s.lon, s.lat, .015), dir(s.lon, s.lat)); pin('chip', '한국', 'jeonju', P(...KR, .05), dir(...KR));
  for (const [i, n] of [['jeonju', '전주'], ['pohang', '포항'], ['gangneung', '강릉'], ['uljin', '울진·삼척'], ['gunwi', '군위'], ['miryang', '밀양']]) { const p = M.kp[i], h = i === 'jeonju' || i === 'pohang' ? .22 : .13; pin('tag', n, null, kf.n.clone().multiplyScalar(LIFT + (p[2] + h) * TS).addScaledVector(kf.e, p[0] * TS).addScaledVector(kf.u, p[1] * TS), null); }
}
function placePins(v) {
  for (const p of pins) { const tag = p.kind === 'tag'; let on = tag ? v.k > .95 && k > .9 : v.globe > .9 && k > .6; if (on && p.n) on = tmp.copy(cam.position).sub(p.pos).normalize().dot(p.n) > .18; if (on) { tmp.copy(p.pos).project(cam); const x = (tmp.x + 1) / 2 * W, y = (1 - tmp.y) / 2 * H; p.x = x; p.y = y; p.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,${p.kind === 'dot' ? -50 : -100}%)`; } if (p.on !== on) { p.on = on; p.e.classList.toggle('off', !on); p.e.tabIndex = on ? 0 : -1; } }
}
/* ── 돌리기 ── */
const cvs = $('#gl'); let hold = null;
cvs.addEventListener('pointerdown', e => { hold = { x: e.clientX, y: e.clientY }; cvs.setPointerCapture?.(e.pointerId); spin.vx = spin.vy = 0; });
cvs.addEventListener('pointermove', e => { if (!hold || k < 1) return; const g = cur.globe > .5, s = g ? .22 * (tall() ? 1.5 : 1) : .25, dx = e.clientX - hold.x, dy = e.clientY - hold.y; hold = { x: e.clientX, y: e.clientY }; spin.vx = -dx * s; spin.vy = dy * s; push(spin.vx, spin.vy); wake(); });
const push = (x, y) => { spin.x += x; spin.y += y; if (cur.globe > .5) spin.y = clamp(cur.lat + spin.y, -75, 80) - cur.lat; else { spin.x = clamp(spin.x, -75, 75); spin.y = clamp(spin.y, cur.t > 40 ? -22 : -10, 25); } };
for (const n of ['pointerup', 'pointercancel']) cvs.addEventListener(n, () => { hold = null; });

let raf = 0, last = 0;
function wake() { if (!raf && gl && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
document.addEventListener('visibilitychange', wake);
function frame(ms) {
  raf = 0; const dt = Math.min(.05, (ms - last) / 1000 || .016), t = calm ? 3 : ms / 1000; last = ms;
  if (k < 1) { k = Math.min(1, k + dt / dur); cur = blend(k); if (k === 1) cur = { ...to, lon: from.lon + wrap(to.lon - from.lon), a: 0 }; }
  else if (!hold) { if (Math.abs(spin.vx) + Math.abs(spin.vy) > .01) { push(spin.vx, spin.vy); spin.vx *= .94; spin.vy *= .94; } if (cur.globe > .5 && !calm) spin.x += dt * 2.2; }
  const v = cur.globe > .5 ? now() : { ...cur, a: (cur.a || 0) - spin.x, t: cur.t - spin.y }, f = aim(v, t); props(v, t, f); for (const l of live) l(t, v); placePins(v); gl.render(scene, cam); if (!calm || k < 1 || hold) wake();
}
function size() { W = innerWidth; H = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(W, H, false); cam.aspect = W / H; if (cur && k >= 1) cur = { ...cur, d: view(at).d }; wake(); }

try {
  D = await (await fetch('content.json')).json(); $('#go').onclick = () => go(D.stops[0].id);
  for (const [i, n] of [['home', '지구'], ...D.stops.map(s => [s.id, s.nav])]) { const b = el('button', '', n); b.onclick = () => go(i); $('#gauge').append(b); } show('home');
  gl = new T.WebGLRenderer({ canvas: cvs, antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const [m, sc, eb, hb] = await Promise.all([json('models.json'), json('scatter.json'), bmp(`earth_${lite ? '2k' : '4k'}.webp`, { imageOrientation: 'flipY' }), bmp('height.webp')]); M = m;
  const c = document.createElement('canvas'); c.width = 720; c.height = 360; const x = c.getContext('2d'); x.drawImage(hb, 0, 0); const d = x.getImageData(0, 0, 720, 360).data; hgt = Uint8Array.from({ length: 720 * 360 }, (_, i) => d[i * 4]);
  const map = new T.Texture(eb); map.flipY = false; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; map.wrapS = T.RepeatWrapping; map.needsUpdate = true;
  earth(map); build3d(sc); buildPins(); cur = { ...view('home'), a: 0 }; to = cur; addEventListener('resize', size); size(); const h = location.hash.slice(1); if (h) go(h); cvs.classList.add('on'); $('#load').style.opacity = 0; setTimeout(() => $('#load').remove(), 600);
} catch (e) { console.warn('지구본 대신 장소 목록으로 보여 줌:', e.message); gl = null; document.documentElement.classList.add('flat'); }
