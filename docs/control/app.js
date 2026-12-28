const $ = s => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, tall = () => innerWidth <= 820, lite = innerWidth <= 820 || (navigator.deviceMemory || 8) <= 4;
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t);
const LITE_ = 1.0e6, FULL_ = 1.35e6, ASP = 1.3;   // ASP: 방 그림의 가로세로 비

/* 이 파일 옆에 있는 그림들. 페이지는 docs/room.html 이고, 첫 화면에서는 팝업(iframe) 안에 열림 */
const file = u => new URL(u, import.meta.url).href;

/* ── 받기 ── */
const bar = $('#load i'); let got = 0; const TOTAL = lite ? LITE_ : FULL_;
async function grab(u) { const r = await fetch(file(u)); if (!r.ok) throw Error(u + ' ' + r.status); const rd = r.body.getReader(), ch = []; for (;;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); got += value.length; bar.style.width = Math.min(97, 3 + got / TOTAL * 94) + '%'; } return new Blob(ch); }
const bmp = async (u, o) => createImageBitmap(await grab(u), o);

/* ── 글 ── */
let D, at = 'home', back = null; const stop = i => i === 'me' ? D.me : D.screens.find(s => s.id === i);
const metrics = (a, n) => { const d = el('dl', 'm'); for (const m of a.slice(0, n)) { const v = el('div'); v.append(el('dt', '', m.v), el('dd', '', m.k)); d.append(v); } return d; };
function row(it) { const li = el('li'), box = it.url ? el('a') : li; if (it.url) box.href = it.url; if (box !== li) li.append(box); box.append(el('b', '', it.name)); if (it.text) box.append(el('span', '', it.text)); return li; }
const list = a => { const u = el('ul'); u.append(...a.map(row)); return u; };
function open(e) {
  back = document.activeElement; const b = $('#body'); b.replaceChildren(); const h = el('h2', '', e.title); h.id = 'pt'; b.append(el('p', 'when', e.when), h); if (e.lead || e.line) b.append(el('p', '', e.lead || e.line)); if (e.metrics?.length) b.append(metrics(e.metrics, 9));
  const wall = !e.img && IDS.includes(e.id); if (wall) { const f = el('figure', 'wall'), i = el('img'); i.src = file(`scr/${e.id}.webp`); i.alt = ''; f.append(i); b.prepend(f); }
  if (e.img) { const f = el('figure'), i = el('img'); i.src = e.img; i.alt = e.cap; f.append(i, el('figcaption', '', e.cap)); b.append(f); }
  if (e.rows?.length) b.append(el('h3', '', '프로젝트'), list(e.rows)); for (const g of e.groups || []) if (g.items.length) b.append(el('h3', '', g.h), list(g.items));
  if (e.links?.length) { const l = el('div', 'lk'); for (const k of e.links) { const a = el('a', 'b', k.label); a.href = k.url; l.append(a); } b.append(l); }
  $('#sheet').classList.add('on'); b.scrollTop = 0; b.focus({ preventScroll: true });
}
const isOpen = () => $('#sheet').classList.contains('on');
function close() { $('#sheet').classList.remove('on'); }

/* ── 주소 ── #quake 처럼 보던 자리를 주소에 남겨, 뒤로 가기가 한 겹씩 닫게 함: '' → #quake → #quake-more, 그리고 #all · #globe */
const here = () => decodeURIComponent(location.hash.slice(1)), up = h => h.endsWith('-more') ? h.slice(0, -5) : '';
function nav(h, swap) { const was = here(); if (h === was) return; const u = h ? '#' + h : location.pathname + location.search; if (swap || (was && !h.startsWith(was) && h !== 'all' && h !== 'globe')) history.replaceState(history.state, '', u); else history.pushState({ in: (history.state?.in || 0) + 1 }, '', u); route(); }   // in: 이 안에서 쌓은 기록 수. 팝업을 닫을 때 그만큼 되돌림
function shut() { if (history.state?.in) history.back(); else nav(up(here()), true); }
function home() { const h = here(); if (h && !h.endsWith('-more') && history.state?.in) history.back(); else nav('', true); }
let shown = '';
function route() {
  let h = here(), sec = ''; if (h.startsWith('s-')) { sec = h; h = 'all'; } const was = shown; shown = h; const over = h === 'all' ? $('#all') : h === 'globe' ? $('#globe') : null;
  $('#all').classList.toggle('on', h === 'all'); $('#globe').classList.toggle('on', h === 'globe'); if (gl && cur && h !== was) { if (h === 'globe') { fly('globe', 1.1); wake(); } else if (was === 'globe') fly(at, 1.1); }
  if (over) { if (was !== h) back = document.activeElement; if (h === 'globe' && !over.querySelector('iframe')) { const f = el('iframe'); f.title = '지구본'; f.src = 'globe/'; over.querySelector('p').after(f); } close(); over.querySelector('[data-shut]').focus({ preventScroll: true }); for (const n of UNDER) $(n).inert = true; if (sec) document.getElementById(sec)?.scrollIntoView(); return; }
  for (const n of UNDER) $(n).inert = false; if (was === 'globe') setTimeout(() => { if (shown !== 'globe') $('#globe iframe')?.remove(); }, 700);   // 지구본은 닫으면 내려서 메모리와 배터리를 아낌
  if (was === 'all' || was === 'globe') back?.focus?.({ preventScroll: true });
  if (!D) return; const more = h.endsWith('-more'), i = (more ? h.slice(0, -5) : h) || 'home'; if (i === 'home' || stop(i)) go(i);
  if (more && stop(i)) { if (!isOpen()) open(stop(i)); } else if (isOpen()) { close(); back?.focus?.({ preventScroll: true }); } wake();
}
/* 전체 내용의 차례: 누르면 그 자리로, 읽는 자리는 표시 */
const toc = [...document.querySelectorAll('.toc a')];
for (const a of toc) a.onclick = e => { e.preventDefault(); $(a.hash).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); };
if (toc.length && globalThis.IntersectionObserver) { const io = new IntersectionObserver(es => { for (const x of es) if (x.isIntersecting) for (const a of toc) { const on = a.hash === '#' + x.target.id; a.classList.toggle('on', on); if (on && tall()) a.parentNode.scrollTo({ left: a.offsetLeft - 60, behavior: 'smooth' }); } }, { root: $('#all'), rootMargin: '-20% 0px -70% 0px' }); for (const a of toc) io.observe($(a.hash)); }
const UNDER = ['main', '#top', '#gauge'], covered = () => shown === 'all' || shown === 'globe' && (!gl || k >= 1);
addEventListener('popstate', route);
/* 팝업 안에서: 포트폴리오로 가는 링크는 새로 열지 않고 팝업을 닫음 */
const inside = parent !== window, leave = go => { if (inside) parent.postMessage({ room: 'close', go }, location.origin); }, front = new URL('../', import.meta.url).href;
if (inside) addEventListener('click', e => { const a = e.target.closest?.('a[href]'); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return; const [u, h] = a.href.split('#'); if (u === front || u === front + 'index.html') { e.preventDefault(); leave(h ? '#' + h : ''); } });
for (const a of document.querySelectorAll('a[href="#all"],a[href="#globe"]')) a.onclick = e => { e.preventDefault(); nav(a.hash.slice(1)); };
for (const b of document.querySelectorAll('[data-shut]')) b.onclick = shut;
for (const a of document.querySelectorAll('#all a[href="globe/"]')) a.onclick = e => { e.preventDefault(); nav('globe', true); };
addEventListener('message', e => { if (e.origin === location.origin && e.data === 'close-globe' && shown === 'globe') shut(); });
$('#x').onclick = shut; $('#veil').onclick = shut;
addEventListener('keydown', e => {
  if (covered()) { if (e.key === 'Escape') shut(); return; }
  if (!isOpen()) { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k && D) step(k); if (e.key === 'Escape') { if (D && at !== 'home') home(); else leave(); } return; }
  if (e.key === 'Escape') shut(); if (e.key === 'Tab') { const f = [...$('#panel').querySelectorAll('button,a[href]')], a = document.activeElement; if (e.shiftKey && (a === f[0] || a === $('#body'))) { f.at(-1).focus(); e.preventDefault(); } else if (!e.shiftKey && a === f.at(-1)) { f[0].focus(); e.preventDefault(); } }
});
const pick = i => i === 'home' ? home() : nav(i);
const order = () => ['home', ...D.screens.map(s => s.id), 'me'];
function step(k) { const o = order(), i = o.indexOf(at); pick(o[clamp((i < 0 ? 0 : i) + k, 0, o.length - 1)]); }
function show(i) {
  const c = $('#card'), s = stop(i), o = order(); $('#scrim').classList.toggle('off', i !== 'home' && i !== 'me'); $('.hero').classList.toggle('off', i !== 'home'); c.classList.toggle('off', i === 'home'); c.replaceChildren(); c.scrollTop = 0;
  const act = el('div', 'act');
  if (s) { c.append(el('p', 'when', s.when), el('h2', '', s.title), el('p', 'place', s.place), el('p', 'line', s.line)); if (s.metrics?.length) c.append(metrics(s.metrics, 3)); const b = el('button', 'more', '자세히 보기'); b.onclick = () => nav(i + '-more'); act.append(b); const n = o[o.indexOf(i) + 1], q = el('button', 'next', n ? '다음: ' + (n === 'me' ? '소개' : stop(n).nav) : '관제실 전체 보기'); q.onclick = () => pick(n || 'home'); act.append(q); }
  c.append(act);
  [...$('#gauge').children].forEach(b => { const on = b.dataset.i === i; if (b.dataset.i === 'globe') return; b.classList.toggle('on', on); b.setAttribute('aria-current', on); if (on && $('#gauge').scrollTo) $('#gauge').scrollTo({ left: b.offsetLeft - ($('#gauge').clientWidth - b.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' }); });
}


const gauge = $('#gauge'), edge = () => { const m = gauge.scrollWidth - gauge.clientWidth; gauge.classList.toggle('l', gauge.scrollLeft > 6); gauge.classList.toggle('r', gauge.scrollLeft < m - 6); };
gauge.addEventListener('scroll', edge, { passive: true }); addEventListener('resize', edge);

/* ── 그리기: 미리 계산한 방(천장 조명 빛과 화면·책상 빛을 따로 저장) 위에 실제 화면 일곱 장과 지구본, 네오를 얹는다 ── */
const VS = '#version 300 es\nin vec2 p;out vec2 f;void main(){f=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FS = `#version 300 es
precision highp float;in vec2 f;out vec4 o;
uniform sampler2D day,glow,aux,map,s0,s1,s2,s3,s4,s5,s6,neo;uniform mat3 h[7];uniform float pw[7];uniform vec4 pulse[8];
uniform vec2 px,c,a,par;uniform float s,kd,kg,t,foc,gk,rt,nk;uniform vec3 gb,nb;
vec3 dec(vec3 e){vec3 y=pow(e,vec3(2.2));return y/max(vec3(1.)-y,vec3(.004));}
vec3 pick(int i,vec2 q){vec3 v;if(i==0)v=texture(s0,q).rgb;else if(i==1)v=texture(s1,q).rgb;else if(i==2)v=texture(s2,q).rgb;else if(i==3)v=texture(s3,q).rgb;else if(i==4)v=texture(s4,q).rgb;else if(i==5)v=texture(s5,q).rgb;else v=texture(s6,q).rgb;return pow(v,vec3(2.2));}
void main(){
 vec2 g=vec2(f.x,1.-f.y)*px;vec2 u=c+(g-a)/vec2(s,s/1.3);
 for(int k=0;k<3;k++){vec2 w=clamp(u,0.,1.);u=c+(g-a)/vec2(s,s/1.3)-par*(texture(aux,w).g-.07);}
 vec2 e=max(max(-u,u-1.),0.);float out_=max(e.x*1.3,e.y);vec2 m=1.-abs(1.-mod(u,2.));
 vec3 d=min(dec(texture(day,m).rgb),vec3(9.)),l=dec(texture(glow,m).rgb);
 vec3 bl=(dec(textureLod(day,m,5.).rgb)*kd+dec(textureLod(glow,m,5.).rgb)*kg)*.05;
 vec3 v=d*kd+l*kg;float mk=texture(aux,m).r;
 if(out_<=0.&&mk>.003)for(int i=0;i<7;i++){vec3 q=h[i]*vec3(u,1.);q.xy/=q.z;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)continue;
  vec3 z=pick(i,q.xy);
  if(i==0)for(int k=0;k<8;k++){vec2 r=(q.xy-pulse[k].xy)*vec2(1.7778,1.);float n=length(r),R=pulse[k].w*pulse[k].z;z+=vec3(1.,.62,.3)*smoothstep(.0035,0.,abs(n-R))*(1.-pulse[k].z)*1.3;}
  if(i==1||i==2){float X=mix(.03,.97,fract(t*.045+float(i)*.4)),Y=step(.16,q.y)*step(q.y,.60);z+=vec3(.35,.75,1.)*smoothstep(.06,0.,X-q.x)*step(q.x,X)*.10*Y+vec3(.5,.85,1.)*smoothstep(.0012,0.,abs(q.x-X))*.6*Y;}
  float w=clamp(pw[i],0.,1.),b=step(abs(q.y-.5),.5*smoothstep(0.,.6,w))*mix(3.,1.,smoothstep(.3,1.,w))*step(.001,w);
  v+=z*b*.92*mk*(foc<0.?1.:abs(foc-float(i))<.5?1.:mix(1.,.45,1.));break;}
 v+=bl;
 // 탁자 위에 뜬 지구본: 원 안에서 구면을 되짚어 지도를 읽는다
 vec2 b2=(u-gb.xy)*vec2(1.,1./1.3)/gb.z;float r2=dot(b2,b2);
 if(gk>.001&&r2<2.6){float rr=sqrt(r2);vec3 hl=vec3(.16,.48,1.);
  if(r2<1.){float zz=sqrt(1.-r2);vec3 n=vec3(b2.x,-b2.y,zz);float ti=.30;n=vec3(n.x,n.y*cos(ti)+n.z*sin(ti),n.z*cos(ti)-n.y*sin(ti));vec2 q=vec2(fract((atan(n.x,n.z)+2.18-rt)/6.2831853+.5),.5-asin(clamp(n.y,-1.,1.))/3.14159265);
   vec3 e2=pow(textureLod(map,q,0.).rgb,vec3(2.2));float g2=dot(e2,vec3(.4,.5,.1));vec3 k2=mix(vec3(.02,.09,.20),vec3(g2)*vec3(.75,1.05,1.35)*2.6,.78)+vec3(1.,.6,.25)*max(0.,e2.r-e2.b*1.15)*1.1;
   float fr=pow(1.-zz,2.6);k2+=hl*fr*1.7;k2*=.90+.10*sin(g.y*2.2);v=mix(v*.35,vec3(0.),.2)+k2*gk*1.05;}
  else v+=hl*pow(max(0.,1.-(rr-1.)/.62),3.4)*.42*gk;}
// 바닥 위에 뜬 네오: 세 AI의 색을 띤 빛의 실이 천천히 돌고, 아래에 투사 고리가 있다
 vec2 b3=(u-nb.xy)*vec2(1.,1./1.3)/nb.z;
 if(nk>.001&&abs(b3.x)<1.5&&abs(b3.y)<1.9){float na=t*.12,r3=length(b3);vec3 h3=vec3(.16,.48,1.);
  if(r3<1.){vec3 e3=pow(texture(neo,mat2(cos(na),-sin(na),sin(na),cos(na))*b3*.5+.5).rgb,vec3(2.2));v=v*(1.-.45*nk*smoothstep(1.,.6,r3))+e3*2.1*nk*smoothstep(1.,.92,r3)*(.94+.06*sin(g.y*2.2));}
  float f3=length(vec2(b3.x/.74,(b3.y-1.36)/.17));v+=nk*h3*(smoothstep(.16,0.,abs(f3-1.))*1.6+smoothstep(1.9,.2,f3)*.30);}
v*=mix(1.,0.,smoothstep(0.,.42,out_))*(1.-.25*smoothstep(.35,1.1,length(f-.5)*1.3));
 v*=.9;vec3 y=(v*(2.51*v+.03))/(v*(2.43*v+.59)+.14);y=pow(clamp(y,0.,1.),vec3(1./2.2));
 float n=fract(sin(dot(g,vec2(12.9898,78.233))+t)*43758.5453);o=vec4(mix(vec3(.039,.051,.063),y+(n-.5)*.012,1.),1.);
}`;
let gl, U = {}, W = 1, H = 1, S = 1, cur, from, to, k = 1, dur = 1, lit = 1, litTo = 1, born = 0, pan = 0, drag = null, mx = 0, my = 0, px = 0, py = 0;
const KD = .34, KG = .56;   // 천장 빛과 화면 빛의 세기
const IDS = ['quake', 'power', 'sensor', 'research', 'fire', 'ssafy', 'pospeak'], inv = [];
/* 네모(0~1) → 네 꼭짓점 행렬, 그리고 그 반대 */
function corners(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, a = x1 - x2, b = x3 - x2, c = x0 - x1 + x2 - x3, d = y1 - y2, e = y3 - y2, f = y0 - y1 + y2 - y3, D = a * e - b * d, g = (c * e - b * f) / D, h = (a * f - c * d) / D;
  const m = [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1]; return m;
}
function homography(q) {
  const [A, B, C, E, F, G, I, J, K] = corners(q);
  return [F * K - G * J, C * J - B * K, B * G - C * F, G * I - E * K, A * K - C * I, C * E - A * G, E * J - F * I, B * I - A * J, A * F - B * E];
}
const at2 = (m, x, y) => { const w = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]; };
function view(i) {
  const m = tall();
  if (i === 'home' || i === 'me') { // 휴대폰은 가운데 화면이 폭에 꽉 차게, PC는 벽 화면 전체가 이름 위에 오게 맞춘다
    if (m) { const s = Math.max(H * ASP, W * .965 / .336) * 1.0; return { cx: .5, cy: clamp(.114 - 72 / (s / ASP), 0, .05), ax: W / 2, ay: 0, s }; }
    const s = Math.max(W * 1.03, H * ASP * 1.02), h = s / ASP; return { cx: .5, cy: clamp((.497 * h - (H - ($('.hero').offsetHeight || 300) - 128)) / h, 0, Math.max(0, .095 - 86 / h)), ax: W / 2, ay: 0, s };
  }
  if (i === 'globe') { const [x, y, z] = D.quads.globe, s = Math.min(W, H) * .42 / z; return { cx: x, cy: y, ax: W * (m ? .5 : .67), ay: H * (m ? .6 : .5), s }; }
  if (i === 'neo') { const [x, y, z] = D.quads.neo, s = (m ? Math.min(W * .4, H * .17) : Math.min(W * .24, H * .3)) / z; return { cx: x, cy: y + z * .18 * ASP, ax: W * (m ? .5 : .67), ay: m ? 66 + H * .2 : H * .47, s }; }
  const q = D.quads[i], x0 = Math.min(...q.map(p => p[0])), x1 = Math.max(...q.map(p => p[0])), y0 = Math.min(...q.map(p => p[1])), y1 = Math.max(...q.map(p => p[1]));
  const L = m ? 10 : Math.min(104, W * .06) + 410 + 40, R = m ? W - 10 : W - 40, A = m ? 66 : 84, B = m ? H * .44 : H - 96, s = Math.min((R - L) / (x1 - x0), (B - A) / (y1 - y0) * ASP);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, ax: (L + R) / 2, ay: (A + B) / 2, s };
}
function fly(i, d) { from = { ...cur, cx: cur.cx + pan }; to = view(i); pan = 0; if (calm) { cur = to; k = 1; } else { k = 0; dur = d; } }
function go(i) { if (i !== 'home' && !stop(i) || at === i) return; if (!cur) { at = i; show(i); return; } at = i; show(i); fly(i, 1.35); wake(); }
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
function tex(n, im) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
let raf = 0, last = 0;
function wake() { if (still) return place(); if (!raf && gl && !document.hidden && !covered()) { last = performance.now(); raf = requestAnimationFrame(frame); } }
document.addEventListener('visibilitychange', wake);
function frame(ms) {
  raf = 0; if (!gl || covered()) return; const dt = Math.min(.05, (ms - last) / 1000 || .016), t = calm ? 3 : ms / 1000; last = ms;
  if (k < 1) { k = Math.min(1, k + dt / dur); const e = ease(k); cur = { s: Math.exp(mix(Math.log(from.s), Math.log(to.s), e)) }; for (const n of ['cx', 'cy', 'ax', 'ay']) cur[n] = mix(from[n], to[n], e); }
  lit += (litTo - lit) * (calm ? 1 : 1 - Math.exp(-dt * 5)); px += (mx - px) * (1 - Math.exp(-dt * 4)); py += (my - py) * (1 - Math.exp(-dt * 4));
  const home = at === 'home' || at === 'me', sway = calm || !home ? 0 : 1, wide = tall() && home ? Math.max(0, .5 - W / cur.s / 2) : 0; if (wide && !drag && !calm && k >= 1 && t - born > 5) pan += dt * .010 * Math.sin((t - born - 5) * .16); pan = clamp(pan, -wide, wide);
  const f = U; gl.uniform2f(f.px, W, H); gl.uniform2f(f.c, cur.cx + pan, cur.cy); gl.uniform2f(f.a, cur.ax, cur.ay); gl.uniform1f(f.s, cur.s); gl.uniform2f(f.par, (px + sway * Math.sin(t * .22) * .35) * .05, (py + sway * Math.sin(t * .17) * .3) * .03);
  gl.uniform1f(f.kd, mix(.0, KD, lit)); gl.uniform1f(f.kg, mix(KG * 1.12, KG, lit)); gl.uniform3f(f.gb, D.quads.globe[0], D.quads.globe[1], D.quads.globe[2]); gl.uniform1f(f.t, t % 1000); gl.uniform1f(f.foc, home ? -1 : IDS.indexOf(at));
  const T = calm ? 9 : t - born; gl.uniform1f(f.rt, Math.max(0, T - 1.5) * .11 % 6.2831853); gl.uniform1f(f.gk, ease(clamp((T - 1.5) / 1.1, 0, 1)) * (home || shown === 'globe' ? 1 : .55)); gl.uniform3f(f.nb, ...D.quads.neo); gl.uniform1f(f.nk, ease(clamp((T - 2.1) / 1.1, 0, 1)) * (home || at === 'neo' ? 1 : .55)); gl.uniform1fv(f.pw, IDS.map((_, i) => clamp((T - .3 - i * .22) / .7, 0, 1)));
  gl.uniform4fv(f.pulse, D.big.slice(0, 8).flatMap(([x, y, m], i) => [x, y, calm ? .5 : (t * .28 + i * .37) % 1, .02 + (m - 6) * .035]));
  gl.drawArrays(gl.TRIANGLES, 0, 3); if (!calm || k < 1 || Math.abs(litTo - lit) > .004) wake();
}
function size() { W = innerWidth; H = innerHeight; S = Math.min(devicePixelRatio, 2); const c = $('#gl'); c.width = W * S; c.height = H * S; gl.viewport(0, 0, c.width, c.height); cur = to = view(at); k = 1; wake(); }
/* ── 3D를 못 그리는 기기 ── 미리 그려 둔 방 그림(가로세로 15%씩 여유)을 같은 시점으로 옮기고, 고른 화면만 원본을 덧댐 */
let still = null, dim = null; const SW = 1600, SH = 1600 / ASP;
function pic(src, cls) { const i = el('img', cls); i.alt = ''; i.draggable = false; i.src = file(src); still.append(i); return i; }
function plain() {
  gl = null; still = el('div'); still.id = 'still'; const i = pic('still.webp', 'room'); $('#gl').classList.remove('on'); $('#gl').before(still); const o = pic('neo.webp', 'neo'), [x, y, z] = D.quads.neo, R = z * SW; o.style.cssText = `left:${x * SW - R}px;top:${y * SH - R}px;width:${2 * R}px;height:${2 * R}px`; place(true);
  return new Promise((ok, no) => { i.onload = ok; i.onerror = no; });
}
function place(now) {
  cur = to = view(at); k = 1; const wide = tall() && (at === 'home' || at === 'me') ? Math.max(0, .5 - W / cur.s / 2) : 0; pan = clamp(pan, -wide, wide);
  still.style.transition = now === true || drag ? 'none' : ''; still.style.transform = `translate(${cur.ax - (cur.cx + pan) * cur.s}px,${cur.ay - cur.cy * cur.s / ASP}px) scale(${cur.s / SW})`;
  if (!litTo && !dim) dim = pic('still_dim.webp', 'room dim'); if (dim) dim.style.opacity = litTo ? 0 : 1;
  for (const i of IDS) { let s = still.querySelector('.' + i); if (i === at && !s) { s = pic(`scr/${i}.webp`, 'scr ' + i); const m = corners(D.quads[i]); s.style.transform = `matrix3d(${[m[0] * SW / 1600, m[3] * SH / 1600, 0, m[6] / 1600, m[1] * SW / 900, m[4] * SH / 900, 0, m[7] / 900, 0, 0, 1, 0, m[2] * SW, m[5] * SH, 0, 1]})`; s.onload = () => { s.style.opacity = at === i ? 1 : 0; }; } else if (s) s.style.opacity = i === at ? 1 : 0; }
}
addEventListener('resize', () => { if (still) { W = innerWidth; H = innerHeight; place(true); } });

/* ── 손 ── */
const cvs = $('#gl');
function hit(e) { const x = cur.cx + pan + (e.clientX - cur.ax) / cur.s, y = cur.cy + (e.clientY - cur.ay) / (cur.s / ASP), g = D.quads.globe; const o = D.quads.neo; if (Math.hypot(x - g[0], (y - g[1]) / ASP) < g[2] * 1.1) return 'globe'; if (Math.hypot(x - o[0], (y - o[1]) / ASP) < o[2] * 1.15) return 'neo'; return IDS.find((n, i) => { const [a, b] = at2(inv[i], x, y); return a >= 0 && a <= 1 && b >= 0 && b <= 1; }); }
cvs.addEventListener('pointermove', e => { if (drag) { pan -= (e.clientX - drag.x) / cur.s; drag.d += Math.abs(e.clientX - drag.x); drag.x = e.clientX; } else if (e.pointerType === 'mouse') { mx = e.clientX / W * 2 - 1; my = e.clientY / H * 2 - 1; cvs.classList.toggle('hit', !!hit(e)); } wake(); });
cvs.addEventListener('pointerdown', e => { drag = { x: e.clientX, d: 0 }; cvs.setPointerCapture?.(e.pointerId); });
cvs.addEventListener('pointerup', e => { const d = drag; drag = null; if (d && d.d < 8) { const h = hit(e); if (h && h !== at) pick(h); else if (!h && at !== 'home') home(); } });
cvs.addEventListener('pointercancel', () => { drag = null; });
$('#lamp').onclick = () => { litTo = litTo > .5 ? 0 : 1; $('#lamp').setAttribute('aria-pressed', !litTo); if (calm) lit = litTo; wake(); };

route();   // 목록과 지구본은 방 그림을 기다리지 않고 바로 엶
try {
  D = await (await fetch(file('content.json'))).json(); $('#go').onclick = () => pick('quake');
  for (const i of [...order().slice(0, -1), 'globe', 'me']) { const b = el('button', '', { home: '관제실', globe: '지구본', me: '소개' }[i] || stop(i).nav); b.dataset.i = i; b.onclick = () => pick(i); gauge.append(b); } show('home'); edge();
  for (const n of IDS) inv.push(homography(D.quads[n])); W = innerWidth; H = innerHeight;
  gl = cvs.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); if (!gl) throw Error('webgl2');
  const q = lite ? '_s' : '', im = await Promise.all([`day${q}.webp`, `glow${q}.webp`, 'aux.webp', '../globe/mini.webp', ...IDS.map(n => `scr/${n}.webp`), 'neo.webp'].map(u => bmp(u, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })));
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
  for (const n of ['px', 'c', 'a', 'par', 's', 'kd', 'kg', 't', 'foc', 'pw', 'pulse', 'h', 'gb', 'gk', 'rt', 'nb', 'nk']) U[n] = gl.getUniformLocation(p, n); ['day', 'glow', 'aux', 'map', 's0', 's1', 's2', 's3', 's4', 's5', 's6', 'neo'].forEach((n, i) => { gl.uniform1i(gl.getUniformLocation(p, n), i); tex(i, im[i]); });
  gl.uniformMatrix3fv(U.h, true, inv.flat());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  addEventListener('resize', size); born = performance.now() / 1000; size(); route(); cvs.classList.add('on'); $('#load').style.opacity = 0; setTimeout(() => $('#load').remove(), 600);
  cvs.addEventListener('webglcontextlost', () => plain().catch(console.error));
} catch (e) {
  console.warn('3D 대신 그림으로 보여 줌:', e.message);
  try { await plain(); route(); $('#load').remove(); } catch { $('#load').classList.add('err'); $('#load span').textContent = '방 그림을 불러오지 못했어요. 글은 그대로 읽을 수 있어요.'; $('#load div').remove(); setTimeout(() => $('#load').remove(), 5000); }
}
