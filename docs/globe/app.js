import * as T from 'three';
const $ = s => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, tall = () => innerWidth <= 820, lite = innerWidth <= 820 || (navigator.deviceMemory || 8) <= 4;
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t), RAD = Math.PI / 180, KR = [127.8, 36.2];

/* 보는 자리. lon·lat 위에서 t만큼 눕혀 d 거리에서 본다. m=휴대폰 거리 */
const VIEW = {
  home: { lon: 118, lat: 24, r: 0, t: 0, d: 4.5, m: 7.6 }, me: { lon: 100, lat: 24, r: 0, t: 0, d: 4.5, m: 7.6 },
  jeonju: { at: 'jeonju', t: 34, d: .92, m: 1.25 }, fire: { lon: 128.6, lat: 36.6, t: 30, d: .66, m: .95 }, pohang: { lon: 129.36, lat: 36.03, t: 38, d: .8, m: 1.1 }, ssafy: { lon: 127.6, lat: 36.3, t: 20, d: 1.15, m: 1.6 },
  ccs: { lon: 3.8, lat: 57, t: 32, d: 1.5, m: 2.1 }, forge: { lon: -112.9, lat: 38.5, t: 34, d: 1.35, m: 1.9 }, calgary: { lon: -114.1, lat: 51.1, t: 34, d: 1.35, m: 1.9 }, ghasha: { lon: 53, lat: 24.6, t: 34, d: 1.3, m: 1.8 },
  korea: { lon: 128.9, lat: 35.7, t: 14, d: .62, m: 1.02 }, jeju: { lon: 126.55, lat: 33.36, t: 46, r: 1.001, d: .062, m: .10 }, ulleung: { lon: 130.87, lat: 37.5, t: 50, r: 1.001, d: .030, m: .047 }, dokdo: { lon: 131.87, lat: 37.24, t: 58, r: 1.0011, d: .0098, m: .0155 },
  now: { lon: 137, lat: 36.5, t: 24, d: 1.45, m: 2.1 },
};
const KIND = { ccs: ['northernlights', 'sleipner', 'porthos', 'uthmaniyah', 'qatar', 'gorgon', 'moomba', 'carbonnet', 'quest', 'weyburn'], fire: ['gangneung', 'uljin', 'gunwi', 'miryang'] };
const POHANG = { id: 'pohang', lon: 129.36, lat: 36.03, name: '포항' };   // 포스코 아카데미. 경력 지도에는 없는 자리
/* 함께 연구한 길: 전주에서 캘거리·아부다비, 캘거리에서 유타 */
const ARCS = [['jeonju', 'calgary'], ['jeonju', 'khalifa'], ['calgary', 'khalifa'], ['calgary', 'forge']];

/* ── 받기 ── */
const bar = $('#load i'); let got = 0; const TOTAL = lite ? .4e6 : .85e6;
async function grab(u) { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); const rd = r.body.getReader(), ch = []; for (;;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); got += value.length; bar.style.width = Math.min(97, 3 + got / TOTAL * 94) + '%'; } return new Blob(ch); }
const bmp = async (u, o) => createImageBitmap(await grab(u), o);

/* ── 글 ── */
let D, at = 'home', back = null; const stop = i => D.stops.find(s => s.id === i), isle = i => D.isles.find(s => s.id === i);
const KOREA = { id: 'korea', when: '한반도와 부속 섬', name: '대한민국', text: '공부하고 연구한 곳이 가장 많은 곳입니다. 이름표를 누르면 제주도, 울릉도, 독도까지 가까이 볼 수 있습니다.' };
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
const order = () => ['home', 'korea', ...D.stops.map(s => s.id)];
function step(k) { const o = order(), i = o.indexOf(isle(at) ? 'korea' : at); go(o[clamp((i < 0 ? 0 : i) + k, 0, o.length - 1)]); }
function show(i) {
  const c = $('#card'), s = stop(i), p = !s && (i === 'korea' ? KOREA : isle(i) || D.spots.find(x => x.id === i)); $('.hero').classList.toggle('off', i !== 'home'); c.classList.toggle('off', i === 'home'); c.replaceChildren(); c.scrollTop = 0;
  const act = el('div', 'act');
  if (s) { c.append(el('p', 'when', s.when), el('h2', '', s.title), el('p', 'place', s.place), el('p', 'line', s.line)); if (s.metrics?.length) c.append(metrics(s.metrics, 3)); const b = el('button', 'more', '자세히 보기'); b.onclick = () => open(s); act.append(b); const n = D.stops[D.stops.indexOf(s) + 1], q = el('button', 'next', n ? '다음: ' + n.nav : '지구 전체 보기'); q.onclick = () => go(n ? n.id : 'home'); act.append(q); }
  else if (p) { c.append(el('p', 'when', p.when), el('h2', '', p.name), el('p', 'line', p.text)); if (p.url) { const a = el('a', 'more', '자세한 과정'); a.href = p.url; act.append(a); } if (i === 'korea') for (const x of D.isles) { const b = el('button', 'next', x.name); b.onclick = () => go(x.id); act.append(b); } const up = isle(i), q = el('button', 'next', up ? '대한민국 보기' : '지구 전체 보기'); q.onclick = () => go(up ? 'korea' : 'home'); act.append(q); }
  c.append(act);
  [...$('#gauge').children].forEach((b, k) => { const on = order()[k] === (isle(i) ? 'korea' : i); b.classList.toggle('on', on); b.setAttribute('aria-current', on); if (on && $('#gauge').scrollTo) $('#gauge').scrollTo({ left: b.offsetLeft - ($('#gauge').clientWidth - b.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' }); });
}

/* ── 장면 ── NASA 위성 사진 위에 저녁 빛, 도시 불빛, 지형 그늘, 해안선을 얹은 지구 */
const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .02, 40); let gl, W = 1, H = 1, U; const live = [];
const dir = (lo, la) => new T.Vector3(Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD), Math.cos(la * RAD) * Math.cos(lo * RAD));
const frameAt = (lo, la) => { const n = dir(lo, la), e = new T.Vector3(Math.cos(lo * RAD), 0, -Math.sin(lo * RAD)); return { n, e, u: n.clone().cross(e) }; };   // 위, 동, 북
const VS = 'varying vec3 p;varying vec3 w;void main(){p=position;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}';
const FS = `precision highp float;varying vec3 p;varying vec3 w;uniform sampler2D day,lit,rel;uniform vec3 sun;uniform float near,close;
#define PI 3.14159265
float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x),f.y);}
void main(){
 vec3 n=normalize(p);float lo=atan(n.x,n.z),la=asin(clamp(n.y,-1.,1.));vec2 uv=vec2(lo/(2.*PI)+.5,la/PI+.5);
 vec2 dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
 vec3 c=textureGrad(day,uv,dx,dy).rgb;vec2 r=textureGrad(rel,uv,dx,dy).rg;float wat=smoothstep(.35,.65,r.g);
 vec2 q=vec2(1./2048.,1./1024.);float hx=textureGrad(rel,uv+vec2(q.x,0.),dx,dy).r-textureGrad(rel,uv-vec2(q.x,0.),dx,dy).r,hy=textureGrad(rel,uv+vec2(0.,q.y),dx,dy).r-textureGrad(rel,uv-vec2(0.,q.y),dx,dy).r;
 vec3 e=normalize(vec3(cos(lo),0.,-sin(lo))),u=cross(n,e);vec3 m=normalize(n-(1.-wat)*2.6*(e*hx+u*hy));
 vec3 v=normalize(cameraPosition-w);float d=dot(n,sun),dm=dot(m,sun),day_=smoothstep(-.12,.32,d);
 c=pow(c,vec3(2.2));float g=dot(c,vec3(.3,.6,.1));vec3 land=mix(vec3(g),c,.72)*1.25,sea=vec3(.006,.022,.042)+c*.32;
 vec3 b=mix(land,sea,wat);vec3 col=b*(max(dm,0.)*2.1*day_+.05);
 col+=b*vec3(.35,.6,1.)*.13*(1.-day_)+vec3(.002,.006,.011);
 if(close>.01){vec2 k=vec2(lo-2.2,la-.6);float z=vn(k*vec2(700.,1500.))*.45+vn(k*vec2(2600.,5600.)+7.)*.33+vn(k*vec2(9000.,19000.)+3.)*.22;col*=1.+wat*close*(z-.5)*.75;}
 vec3 h=normalize(sun+v);col+=wat*day_*(1.-near)*vec3(1.,.86,.66)*(pow(max(dot(n,h),0.),140.)*.30+pow(max(dot(n,h),0.),18.)*.02);
 float l=textureGrad(lit,uv,dx,dy).r;l=l*l*3.4+l*.7;col+=vec3(1.,.62,.28)*l*(mix(2.6,.16,day_))*(1.+near*.5);
 float f=1.-max(dot(n,v),0.);col+=vec3(.16,.42,.95)*pow(f,3.6)*(.07+.95*smoothstep(-.3,.5,d));
 col=col/(1.+col*.55);gl_FragColor=vec4(pow(col,vec3(1./2.2)),1.);}`;
const sunDir = new T.Vector3(1, 0, 0);
const tex = b => { const t = new T.Texture(b); t.flipY = false; t.wrapS = T.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
function earth(day, lit, rel) {
  U = { day: { value: tex(day) }, lit: { value: tex(lit) }, rel: { value: tex(rel) }, sun: { value: sunDir }, near: { value: 0 }, close: { value: 0 } };
  scene.add(new T.Mesh(new T.SphereGeometry(1, 192, 128), new T.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS })));
  scene.add(new T.Mesh(new T.SphereGeometry(1.16, 96, 64), new T.ShaderMaterial({ uniforms: { sun: U.sun }, side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: VS,
    fragmentShader: 'precision highp float;varying vec3 p;varying vec3 w;uniform vec3 sun;void main(){vec3 v=normalize(w-cameraPosition);float t=-dot(cameraPosition,v);vec3 c=cameraPosition+v*t;float r=length(c),h=(r-1.)/.16;if(h<-.02)discard;float a=pow(clamp(1.-h,0.,1.),5.)*(.22+.78*smoothstep(-.5,.6,dot(normalize(c),sun)));gl_FragColor=vec4(vec3(.22,.52,1.)*a*.95,a*.6);}' })));
}
/* 해안선과 국경 */
let coast, border;
function lines(buf) {
  const v = new DataView(buf), A = [[], []]; let o = 0;
  while (o < v.byteLength) { const n = v.getUint16(o, true), k = v.getInt16(o + 2, true); o += 4; let q = null; for (let i = 0; i < n; i++, o += 4) { const c = dir(v.getInt16(o, true) / 32767 * 180, v.getInt16(o + 2, true) / 32767 * 90).multiplyScalar(1.0009); if (q) A[k].push(q.x, q.y, q.z, c.x, c.y, c.z); q = c; } }
  const mk = (a, c) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(a), 3)); const l = new T.LineSegments(g, new T.LineBasicMaterial({ color: c, transparent: true, opacity: .3, depthWrite: false })); scene.add(l); return l; };
  coast = mk(A[0], '#9fd4ff'); border = mk(A[1], '#7f9fb5');
}
/* 표식: 땅 위의 고리와 점, 위로 뻗는 빛 */
const spotAt = i => i === 'pohang' ? POHANG : D.spots.find(s => s.id === i), ringG = new T.RingGeometry(.72, 1, 48), dotG = new T.CircleGeometry(.36, 32), marks = [];
function lay(m, lo, la, h = .0022) { const f = frameAt(lo, la); m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(f.e, f.u, f.n)); m.position.copy(f.n).multiplyScalar(1 + h); return m; }
function mark(s, c, big) {
  const M_ = o => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide }), g = lay(new T.Group(), s.lon, s.lat), ring = new T.Mesh(ringG, M_(.95)), dot = new T.Mesh(dotG, M_(1)), pulse = new T.Mesh(ringG, M_(.6)); g.add(ring, dot, pulse);
  if (big) { const b = new T.Mesh(new T.CylinderGeometry(.08, .16, 1, 12, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(c) } }, vertexShader: 'varying float y;void main(){y=position.y+.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float y;uniform vec3 c;void main(){gl_FragColor=vec4(c,pow(1.-y,1.6)*.85);}' })); b.rotation.x = Math.PI / 2; b.scale.set(1, 9, 1); b.position.z = 4.5; g.add(b); }
  scene.add(g); marks.push({ g, pulse, id: s.id, big }); const ph0 = marks.length - 1, ph = marks.length * .37; live.push((t, v) => { const z = clamp(v.d, .55, 2.6) * (big ? .0088 : .006); g.scale.setScalar(z); g.visible = !marks[ph0].dim && (v.globe < .5 || marks[ph0].home); const k = calm ? .4 : (t * .45 + ph) % 1; pulse.scale.setScalar(1 + k * 1.8); pulse.material.opacity = .6 * (1 - k); });
}
/* 함께 연구한 길 */
function arc(a, b) {
  const A = dir(a.lon, a.lat), B = dir(b.lon, b.lat), w = A.angleTo(B), P = []; for (let i = 0; i <= 90; i++) { const k = i / 90, p = A.clone().multiplyScalar(Math.sin((1 - k) * w)).addScaledVector(B, Math.sin(k * w)).normalize(); P.push(p.multiplyScalar(1.002 + Math.sin(Math.PI * k) * w * .075)); }
  const g = new T.TubeGeometry(new T.CatmullRomCurve3(P), 120, .0021, 6), u = { t: { value: 0 }, o: { value: 1 } }; const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying float x;void main(){x=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float x;uniform float t,o;void main(){float d=fract(x-t);gl_FragColor=vec4(mix(vec3(.35,.68,1.),vec3(1.,.8,.5),smoothstep(.86,1.,d)),(.30+.7*smoothstep(.8,1.,d))*o);}' })); scene.add(m);
  const ph = live.length * .23; live.push((t, v) => { u.t.value = (t * .13 + ph) % 1; u.o.value = clamp((v.d - 1.1) / 1.2, 0, 1); m.visible = u.o.value > .01; });
}
/* 대한민국의 섬: 위성 사진에서는 점보다 작아서 해안선대로 땅을 세운다. 독도는 동도와 서도 */
const DOKDO = [{ lon: 131.8790, lat: 37.2340, a: .0190, b: .0125, h: .8, r: .5 }, { lon: 131.8500, lat: 37.2470, a: .0160, b: .0135, h: 1, r: 2.1 }];
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1, y * 2.1) * .28 + noise(x * 4.3, y * 4.3) * .17;
function island(s, ring, top, rock) {
  const K = 34, q = Math.cos(s.lat * RAD), N = 180, out = [], P = [], C = [], I = [], c = new T.Color(), n = ring.length;
  const cum = [0]; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; cum.push(cum[i] + Math.hypot((b[0] - a[0]) * q, b[1] - a[1])); }
  for (let i = 0, j = 0; i < N; i++) { const l = cum[n] * i / N; while (cum[j + 1] < l) j++; const a = ring[j], b = ring[(j + 1) % n], f = (l - cum[j]) / (cum[j + 1] - cum[j] || 1); out.push([mix(a[0], b[0], f) - s.lon, mix(a[1], b[1], f) - s.lat]); }
  const span = Math.max(...out.map(p => Math.hypot(p[0], p[1])));
  for (let r = 0; r <= K; r++) for (let i = 0; i < N; i++) {
    const t = r / K, x = out[i][0] * t, y = out[i][1] * t, X = x / span * 5 + 9, Y = y / span * 5 + 9, m = fbm(X, Y); let h;
    if (rock) h = Math.pow(1 - t ** 2.6, .55) * (.45 + .55 * fbm(X * .55, Y * .55) + .30 * (1 - t)) * (.86 + .28 * noise(X * 5, Y * 5)); else h = Math.exp(-t * t * 5.2) * .8 + (1 - t) * .22 + (m - .5) * .34 * ease(clamp((1 - t) * 3, 0, 1)); h = r === K ? -.02 : Math.max(.012, h);
    const d = dir(s.lon + x, s.lat + y).multiplyScalar(1.0010 + top * h); P.push(d.x, d.y, d.z);
    if (rock) c.set('#8b8378').lerp(tint.set('#5d6b46'), clamp((h - .5) * 3 + (m - .5) * 1.6, 0, .85)).multiplyScalar(.62 + .5 * noise(h * 16, X) + m * .3); else c.set('#5b7345').lerp(tint.set('#33502f'), clamp(h * 2.6 + (m - .5) * .8, 0, 1)).lerp(tint.set('#7c6b52'), clamp((h - .68) * 3.4, 0, .85)).multiplyScalar(.75 + m * .5);
    C.push(c.r, c.g, c.b);
  }
  for (let r = 0; r < K; r++) for (let i = 0; i < N; i++) { const a = r * N + i, b = r * N + (i + 1) % N; I.push(a, a + N, b, b, a + N, b + N); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const M_ = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { sun: { value: sunDir } }, vertexShader: 'attribute vec3 color;varying vec3 c,n,p;void main(){c=color;n=normal;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'precision highp float;varying vec3 c,n,p;uniform vec3 sun;void main(){vec3 m=normalize(n),u=normalize(p);if(dot(m,u)<0.)m=-m;vec3 k=c*(max(dot(m,sun),0.)*vec3(2.5,2.2,1.8)+vec3(.16,.21,.28)*(.5+.5*dot(m,u)));k=k/(1.+k*.55);gl_FragColor=vec4(pow(k,vec3(1./2.2)),1.);}' });
  const mesh = new T.Mesh(g, M_), sP = [], sA = [], sI = []; for (const [r, a] of [[.96, .85], [1.05, .55], [1.18, .2], [1.42, 0]]) for (let i = 0; i < N; i++) { const l = Math.hypot(out[i][0] * q, out[i][1]) || 1, w = (r - 1) * span * .8 * (.75 + .5 * noise(i / N * 9, 3)), d = dir(s.lon + out[i][0] * (1 + w / l), s.lat + out[i][1] * (1 + w / l)).multiplyScalar(1.0010 - (r - .96) * 1e-5); sP.push(d.x, d.y, d.z); sA.push(a); }
  for (let r = 0; r < 3; r++) for (let i = 0; i < N; i++) { const a = r * N + i, b = r * N + (i + 1) % N; sI.push(a, a + N, b, b, a + N, b + N); }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sP, 3)); sg.setAttribute('a', new T.Float32BufferAttribute(sA, 1)); sg.setIndex(sI);   // 얕은 바다
  const shoal = new T.Mesh(sg, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, vertexShader: 'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;void main(){gl_FragColor=vec4(mix(vec3(.16,.42,.52),vec3(.62,.80,.80),smoothstep(.5,.85,v)),v);}' })); shoal.renderOrder = -1;
  scene.add(shoal, mesh); live.push((t, v) => { mesh.visible = shoal.visible = v.globe < .5; });
}
const tint = new T.Color();
function isles() {
  for (const s of D.isles) if (s.ring.length) island(s, s.ring.map(p => [s.lon + (p[0] - s.lon) * s.size, s.lat + (p[1] - s.lat) * s.size]), s.h);
    else for (const o of DOKDO) island(o, Array.from({ length: 60 }, (_, i) => { const a = i / 60 * 2 * Math.PI, f = .72 + .56 * noise(Math.cos(a) * 1.7 + o.r * 9, Math.sin(a) * 1.7 + 4) + .10 * Math.sin(a * 5 + o.r); return [o.lon + Math.cos(a) * o.a * f, o.lat + Math.sin(a) * o.b * f]; }), s.h * o.h, true);
}
let quake;
function things() {
  const main = { jeonju: 1, calgary: 1, forge: 1, ghasha: 1, khalifa: 1, sleipner: 1, pohang: 1 };
  for (const s of [...D.spots, POHANG]) mark(s, KIND.fire.includes(s.id) ? '#ff6a4d' : KIND.ccs.includes(s.id) ? '#6fc0ff' : '#ffb35c', main[s.id] && !KIND.ccs.includes(s.id));
  for (const [a, b] of ARCS) arc(spotAt(a), spotAt(b));
  // 지진: 벽 화면과 같은 색. 규모가 클수록 큰 원
  quake = new T.InstancedMesh(new T.CircleGeometry(1, 20), new T.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending }), D.quakes.length); quake.frustumCulled = false; const o = new T.Object3D(), c = new T.Color(); D.quakes.forEach((q, i) => quake.setColorAt(i, c.set(q[2] >= 6.5 ? '#ff5a3c' : q[2] >= 5.5 ? '#ff8f4c' : '#ffc27a'))); scene.add(quake); let last = -1;
  live.push((t, v) => { quake.visible = v.q > .01; if (v.q === last || !quake.visible) return; last = v.q; D.quakes.forEach(([lo, la, m], i) => { const g = ease(clamp(v.q * 2.2 - i / D.quakes.length * 1.2, 0, 1)); lay(o, lo, la, .0016 + i * 1e-6); o.scale.setScalar((.0011 + Math.max(0, m - 4) ** 1.7 * .0021) * g + 1e-6); o.updateMatrix(); quake.setMatrixAt(i, o.matrix); }); quake.instanceMatrix.needsUpdate = true; });
}

/* ── 카메라 ── */
let cur, from, to, k = 1, dur = 1, spin = { x: 0, y: 0, vx: 0, vy: 0 };
function view(i) {
  let v = VIEW[i]; const s = !v ? spotAt(i) : v.at ? spotAt(v.at) : v; if (!v) v = { t: 32, d: s.kr ? .8 : 1.3, m: s.kr ? 1.1 : 1.85 };
  const o = { r: 1, t: 0, q: 0, globe: 0, ...v, lon: s.lon, lat: s.lat }; o.d = tall() ? v.m * clamp(.5 / (innerWidth / innerHeight), .85, 1.2) : v.d * Math.max(1, 1.5 / (innerWidth / innerHeight));
  if (i === 'now') o.q = 1; if (o.r === 0) o.globe = 1; return o;
}
const wrap = a => ((a + 180) % 360 + 360) % 360 - 180;
function now() { return { ...cur, lon: cur.lon + spin.x, lat: clamp(cur.lat + spin.y, -75, 80) }; }
function go(i) {
  if (!stop(i) && i !== 'home' && i !== 'korea' && !isle(i) && !D.spots.some(s => s.id === i)) return; if (i === 'me' || i === 'home') { if (at === i && k >= 1) return; }
  from = cur ? now() : null; if (from && !cur.globe) { from.lon = cur.lon; from.lat = cur.lat; from.a = spin.x; } to = view(i); if (cur && to.globe) { to.lon = from.lon; to.lat = 22; } spin = { x: 0, y: 0, vx: 0, vy: 0 }; at = i; show(i); focus();
  if (!from || calm) { cur = { ...to, a: 0 }; k = 1; } else { const d = dir(from.lon, from.lat).angleTo(dir(to.lon, to.lat)); from.hop = d * (Math.min(from.d, to.d) < 3 ? .95 : .2); k = 0; dur = 1.5 + d * .75; } wake();
}
/* 고른 자리와 상관없는 표식은 흐리게 */
function focus() { document.documentElement.classList.toggle('zoom', !!isle(at)); const near = at === 'ccs' ? KIND.ccs : at === 'fire' ? KIND.fire : at === 'now' || isle(at) ? [] : null; for (const m of marks) { m.dim = near && !near.includes(m.id); m.g.visible = !m.dim; m.home = m.big || KIND.ccs.includes(m.id); } }
function blend(t) {
  const e = ease(t), o = {}; for (const n of ['lat', 'r', 't', 'd', 'q', 'globe']) o[n] = mix(from[n], to[n], e); o.lon = from.lon + wrap(to.lon - from.lon) * e; o.d += Math.sin(Math.PI * e) * from.hop; o.a = mix(from.a || 0, 0, e); return o;
}
const F = new T.Vector3, tmp = new T.Vector3;
function aim(v, t) {
  const f = frameAt(v.lon, v.lat); F.copy(f.n).multiplyScalar(v.r); const s = v.t * RAD, a = ((v.a || 0) + (calm || v.globe > .5 ? 0 : Math.sin(t * .3) * 3)) * RAD, back = f.u.clone().multiplyScalar(-Math.cos(a)).addScaledVector(f.e, Math.sin(a));
  cam.position.copy(F).addScaledVector(f.n, Math.cos(s) * v.d).addScaledVector(back, Math.sin(s) * v.d); cam.up.copy(f.n).multiplyScalar(Math.sin(s)).addScaledVector(back, -Math.cos(s)); cam.lookAt(F);
  const m = tall(), g = v.globe; cam.setViewOffset(W, H, m ? 0 : -W * mix(.17, .17, g), m ? H * mix(.2, at === 'home' ? -.10 : .17, g) : 0, W, H); cam.near = v.d * .1; cam.far = v.d + 4; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const R = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), Up = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), Bk = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 2);
  // 해는 늘 화면 왼쪽 위에 있어, 지구 전체에서는 오른쪽이 밤이 되고 가까이서는 저녁 빛이 비스듬히 든다
  sunDir.copy(R).multiplyScalar(mix(-.86, -.98, g)).addScaledVector(Up, mix(.42, .42, g)).addScaledVector(Bk, mix(.34, .30, g)).normalize(); U.near.value = clamp((2 - v.d) / 1.2, 0, 1); U.close.value = clamp((.22 - v.d) / .12, 0, 1);
  coast.material.opacity = mix(.20, .62, U.near.value); border.material.opacity = mix(.05, .30, U.near.value); return f;
}
/* ── 이름표 ── */
const pins = [], KR_AT = { id: 'korea', lon: KR[0], lat: KR[1] };
function pin(kind, name, id, s) { const e = el('button', 'pin off ' + kind); e.append(el('i'), el('b', '', name)); e.onclick = () => go(id); $('#pins').append(e); const n = dir(s.lon, s.lat); pins.push({ e, kind, pos: n.clone().multiplyScalar(s.h ? 1.001 + s.h * 1.15 : 1.003), n, id: s.id }); }
function buildPins() {
  for (const s of D.isles) pin('dot isle', s.name, s.id, s);
  const main = { calgary: 'calgary', forge: 'forge', ghasha: 'ghasha', sleipner: 'ccs' };
  pin('chip far', '대한민국', 'korea', KR_AT);
  for (const s of D.spots) pin(main[s.id] ? 'chip' : 'dot', main[s.id] ? { sleipner: '북해 CO₂ 저장소' }[s.id] || stop(main[s.id]).nav : s.id === 'jeonju' ? '전주' : s.name.replace(/ \(.*/, ''), main[s.id] || s.id, s); pin('dot', '포항', 'pohang', POHANG);
}
function placePins(v) {
  const box = [];
  for (const p of pins) {
    const far = v.globe > .9, m = marks.find(x => x.id === p.id); let on = k > .6 && !(m && m.dim) && (far ? p.kind.startsWith('chip') : p.kind !== 'chip far'); if (on) on = tmp.copy(cam.position).sub(p.pos).normalize().dot(p.n) > .16;
    if (on) { tmp.copy(p.pos).project(cam); const x = (tmp.x + 1) / 2 * W, y = (1 - tmp.y) / 2 * H, w = (p.w ??= ((p.e.lastChild?.offsetWidth || 90) + 14)), h = 34; if (x < -20 || x > W + 20 || y < 40 || y > H - 40) on = false; else { const R = [x, y - h, x + w, y], L = [x - w, y - h, x, y], B = [x, y, x + w, y + h], L2 = [x - w, y, x, y + h], ok = r => r[0] > 4 && r[2] < W - 4 && !box.some(b => r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1]), i = [R, L, B, L2].findIndex(ok); if (i < 0) on = false; else { box.push([R, L, B, L2][i]); p.e.dataset.p = 'rlbk'[i]; p.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } } }
    if (p.on !== on) { p.on = on; p.e.classList.toggle('off', !on); p.e.tabIndex = on ? 0 : -1; }
  }
}
/* ── 돌리기 ── */
const cvs = $('#gl'); let hold = null;
cvs.addEventListener('pointerdown', e => { hold = { x: e.clientX, y: e.clientY }; cvs.setPointerCapture?.(e.pointerId); spin.vx = spin.vy = 0; });
cvs.addEventListener('pointermove', e => { if (!hold || k < 1) return; const g = cur.globe > .5, s = g ? .22 * (tall() ? 1.5 : 1) : .12, dx = e.clientX - hold.x, dy = e.clientY - hold.y; hold = { x: e.clientX, y: e.clientY }; spin.vx = -dx * s; spin.vy = dy * s; push(spin.vx, spin.vy); wake(); });
const push = (x, y) => { spin.x += x; spin.y += y; if (cur.globe > .5) spin.y = clamp(cur.lat + spin.y, -75, 80) - cur.lat; else { spin.x = clamp(spin.x, -75, 75); spin.y = clamp(spin.y, cur.t > 40 ? -22 : -10, 25); } };
for (const n of ['pointerup', 'pointercancel']) cvs.addEventListener(n, () => { hold = null; });

let raf = 0, last = 0;
function wake() { if (!raf && gl && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
document.addEventListener('visibilitychange', wake);
function frame(ms) {
  raf = 0; const dt = Math.min(.05, (ms - last) / 1000 || .016), t = calm ? 3 : ms / 1000; last = ms;
  if (k < 1) { k = Math.min(1, k + dt / dur); cur = blend(k); if (k === 1) cur = { ...to, lon: from.lon + wrap(to.lon - from.lon), a: 0 }; }
  else if (!hold) { if (Math.abs(spin.vx) + Math.abs(spin.vy) > .01) { push(spin.vx, spin.vy); spin.vx *= .94; spin.vy *= .94; } if (cur.globe > .5 && !calm) spin.x -= dt * 1.6; }
  const v = cur.globe > .5 ? now() : { ...cur, a: (cur.a || 0) - spin.x, t: cur.t - spin.y }; aim(v, t); for (const l of live) l(t, v); placePins(v); gl.render(scene, cam); if (!calm || k < 1 || hold) wake();
}
function size() { W = innerWidth; H = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(W, H, false); cam.aspect = W / H; if (cur && k >= 1) cur = { ...cur, d: view(at).d }; wake(); }

try {
  D = await (await fetch('content.json')).json(); $('#go').onclick = () => go(D.stops[0].id);
  for (const [i, n] of [['home', '지구'], ['korea', '대한민국'], ...D.stops.map(s => [s.id, s.nav])]) { const b = el('button', '', n); b.onclick = () => go(i); $('#gauge').append(b); } show('home');
  gl = new T.WebGLRenderer({ canvas: cvs, antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); gl.outputColorSpace = T.LinearSRGBColorSpace;
  const q = lite ? '2k' : '4k', op = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, [day, lit, rel, ln] = await Promise.all([bmp(`day_${q}.webp`, op), bmp(`lights_${q}.webp`, op), bmp('relief.webp', op), grab('lines.bin').then(b => b.arrayBuffer())]);
  earth(day, lit, rel); lines(ln); things(); isles(); buildPins(); cur = { ...view('home'), a: 0 }; to = cur; addEventListener('resize', size); size(); const h = location.hash.slice(1); if (h) go(h); cvs.classList.add('on'); $('#load').style.opacity = 0; setTimeout(() => $('#load').remove(), 600);
} catch (e) { console.warn('지구본 대신 장소 목록으로 보여 줌:', e.message); gl = null; document.documentElement.classList.add('flat'); }
