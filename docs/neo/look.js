// NEO's look on the phone, the same threads of light as the PC app (its neo_look.js): a ball while waiting, two linked rings
// while taking a request, braids in the models' colours while working, a flower when something arrives, a thin ring while the PC is off.
const COLORS = { idle: [102, 220, 245], thinking: [185, 166, 255], working: [255, 199, 119], done: [127, 220, 174], offline: [255, 179, 122] };
const PHASES = Object.keys(COLORS), STRANDS = 108, STEPS = 150;
const VERT = `precision highp float;
attribute vec2 a;
uniform float uT,uTurn,uVoice,uForm,uHalf;uniform vec2 uGaze;uniform vec3 uK,uLit;
uniform float uListen,uSpeak,uThink,uWork,uDone,uFail,uOff;
varying vec3 vC;
const float TAU=6.2831853;
float hs(float n){return fract(sin(n*91.7)*4375.85);}
mat2 rot(float t){float c=cos(t),s=sin(t);return mat2(c,-s,s,c);}
vec3 ring(float ph,float th,float A,float B){return vec3((A+B*cos(th))*cos(ph),(A+B*cos(th))*sin(ph),B*sin(th));}
void main(){
    float u=a.x*TAU,v=a.y,V=v*TAU,s=hs(v+.13);
    float idleW=max(0.,1.-uListen-uThink-uWork-uDone-uFail-uOff);
    float br=.02*sin(uT*1.2);
    vec3 p0=ring(u,u+V+uTurn*1.5,.42+br,.37+.02*s+uSpeak*uVoice*.12*sin(u*6.-uT*7.));p0.yz=rot(.5+.12*sin(uTurn))*p0.yz;p0.xz=rot(.3*sin(uTurn*.7))*p0.xz;
    vec3 p1=ring(u,u*2.+V,.66,.1+.04*s+uVoice*.17*abs(sin(u*5.+uT*3.)*cos(u*2.-uT*2.)));p1.yz=rot(.28)*p1.yz;
    float side=step(.5,v)*2.-1.;vec3 p2=ring(u,u+V*2.+uTurn*3.,.40,.12);
    if(side>0.)p2=p2.xzy;p2.x+=side*.22;p2.xy=rot(.5+uTurn*.9)*p2.xy;p2.yz=rot(.45)*p2.yz;
    float g=floor(v*3.),w=fract(v*3.);float th=u*3.+g*TAU/3.-uTurn*7.;
    vec3 c3=ring(u,th,.6,.17);vec3 p3=c3+(.05+.03*s)*vec3(cos(w*TAU+u*3.)*cos(u),cos(w*TAU+u*3.)*sin(u),sin(w*TAU+u*3.));p3.yz=rot(.4)*p3.yz;p3.xy=rot(uTurn*.8)*p3.xy;
    float pet=.5+.5*cos(u*8.+V*.5);float R=mix(.3,.93,pow(pet,.55)*(.3+.7*v));vec3 p4=vec3(cos(u+V*.12)*R,sin(u+V*.12)*R,.25*(1.-v)*pet);p4.yz=rot(.3)*p4.yz;
    vec3 p5=ring(u,u+V,.44,.3);p5.y=p5.y*.42-.12-.26*s*pow(abs(sin(u*.5+s*6.)),3.);p5.x*=1.08;p5.yz=rot(.5)*p5.yz;
    vec3 p6=ring(u,u+V,.62,.09);p6.yz=rot(.9)*p6.yz;
    vec3 p=p0*idleW+p1*uListen+p2*uThink+p3*uWork+p4*uDone+p5*uFail+p6*uOff;
    p*=.6+.4*uForm;
    p.xz=rot(uGaze.x*.4)*p.xz;p.yz=rot(uGaze.y*.3)*p.yz;
    float k=3.6/(3.6-p.z);gl_Position=vec4(p.xy*k*.98,0.,1.);
    float lead=fract(a.x-uT*(.09+.12*s+.25*uWork)+s*7.);float run=pow(lead,14.);
    float depth=smoothstep(-.8,.7,p.z);
    float gi=floor(v*3.);vec3 m=gi<.5?vec3(.31,.84,.63)*(.25+uLit.x):gi<1.5?vec3(1.,.6,.48)*(.25+uLit.y):vec3(.5,.69,1.)*(.25+uLit.z);
    vec3 tint=mix(uK*mix(vec3(.45,.7,1.),vec3(1.),depth),mix(uK,m,.8),uWork);
    vC=(tint*(.10+.5*depth*depth)+mix(tint,vec3(1.),.6)*run*1.5)*(.4+.6*uForm)*(1.-.45*uOff)*(1.+.3*uListen);
}`;
const FRAG = `precision highp float;varying vec3 vC;uniform float uGain;void main(){gl_FragColor=vec4(vC*uGain,max(vC.r,max(vC.g,vC.b))*uGain);}`;

// Draws on `canvas` and copies itself to the small round `copies`. Returns null when the browser has no WebGL.
export function presence(canvas, copies = []) {
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const m = { t: 5, turn: 1.4, form: .2, c: [...COLORS.offline], lit: [0, 0, 0], w: Object.fromEntries(PHASES.map(p => [p, p === 'offline' ? 1 : 0])) };
  let phase = 'offline', want = [0, 0, 0], at = null, n = 0, last = 0, frame = 0;
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
  if (!gl) return null;
  function setup() {
    const g = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(g, s);
    }
    gl.linkProgram(g);
    if (!gl.getProgramParameter(g, gl.LINK_STATUS)) return false;
    gl.useProgram(g);
    const d = new Float32Array(STRANDS * STEPS * 4); let i = 0;
    for (let v = 0; v < STRANDS; v++) for (let u = 0; u < STEPS; u++) { d[i++] = u / STEPS; d[i++] = v / STRANDS; d[i++] = (u + 1) / STEPS; d[i++] = v / STRANDS; }
    n = i / 2; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    const a = gl.getAttribLocation(g, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const known = {}; at = k => known[k] ??= gl.getUniformLocation(g, k);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0);
    return true;
  }
  if (!setup()) return null;
  function advance(dt) {
    const k = 1 - Math.exp(-dt * 3.4); m.t += dt;
    for (const p of PHASES) m.w[p] += ((p === phase ? 1 : 0) - m.w[p]) * k;
    m.c = m.c.map((v, i) => v + (COLORS[phase][i] - v) * k); m.lit = m.lit.map((v, i) => v + (want[i] - v) * k);
    m.turn += dt * (.22 + m.w.thinking * .45 + m.w.working * .2 - m.w.offline * .16);
    m.form += (1 - m.form) * (1 - Math.exp(-dt * 2));
  }
  function draw() {
    if (!at) return;
    const size = Math.round((canvas.clientWidth || 96) * Math.min(2, devicePixelRatio || 1));
    if (canvas.width !== size) canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size); gl.clear(gl.COLOR_BUFFER_BIT);
    const f = { uT: m.t, uTurn: m.turn, uVoice: 0, uForm: m.form, uListen: 0, uSpeak: 0, uThink: m.w.thinking, uWork: m.w.working, uDone: m.w.done, uFail: 0, uOff: m.w.offline, uGain: canvas.clientWidth ? .6 : .8 };
    for (const k in f) gl.uniform1f(at(k), f[k]);
    gl.uniform2f(at('uGaze'), 0, 0); gl.uniform3fv(at('uK'), m.c.map(v => v / 255)); gl.uniform3fv(at('uLit'), m.lit);
    gl.drawArrays(gl.LINES, 0, n);
    for (const c of copies) { const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0, c.width, c.height); }
  }
  function tick(now) {
    frame = 0;
    if (document.hidden) { last = 0; return; }
    if (now - last >= (canvas.clientWidth ? 30 : 90)) { const dt = last ? Math.min(.1, (now - last) / 1000) : .033; last = now; advance(dt); draw(); }
    frame = requestAnimationFrame(tick);
  }
  function wake() {
    if (still.matches) { for (let i = 0; i < 40; i++) advance(.1); draw(); return; }   // no motion: one settled picture
    if (!frame) frame = requestAnimationFrame(tick);
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); at = null; });
  canvas.addEventListener('webglcontextrestored', () => { setup(); wake(); });
  document.addEventListener('visibilitychange', wake); addEventListener('hashchange', () => setTimeout(wake)); still.addEventListener('change', wake);
  wake();
  return { show(next, lit = []) { phase = COLORS[next] ? next : 'idle'; want = lit.length ? [0, 1, 2].map(i => lit.includes(i) ? 1 : 0) : [.5, .5, .5]; wake(); } };
}
