const WHAT="p";
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path';
const root=path.resolve('docs'),T={'.js':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html','.webp':'image/webp','.png':'image/png'};
const srv=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f+='/index.html';if(!fs.existsSync(f)){r.statusCode=404;return r.end();}r.setHeader('content-type',T[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));}).listen(8123);
const b=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}); fs.mkdirSync('/tmp/out',{recursive:true});
for(const [n,w,h,m] of [['pc',1440,900,0],['ph',390,844,1],['sm',360,640,1],['ls',844,390,1]]){
 const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,isMobile:!!m,hasTouch:!!m}); await c.addInitScript(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){return g.call(this,t,o?{...o,failIfMajorPerformanceCaveat:false}:o)}});
 const p=await c.newPage(); p.on('pageerror',e=>console.log('ERR',n,e.message)); p.on('console',e=>{if(/error|warn/.test(e.type()))console.log(e.type(),n,e.text())});
 const S=async(k,u,s,f)=>{const t=Date.now();await p.goto('about:blank');await p.goto('http://localhost:8123/'+u,{waitUntil:'load',timeout:90000}).catch(e=>console.log('goto',e.message));await p.waitForTimeout(s);if(f)await f();await p.screenshot({path:`/tmp/out/${n}_${k}.png`,timeout:90000}).catch(e=>console.log('shot',k,e.message));console.log(n,k,'still' ,await p.evaluate(()=>[!!document.querySelector('#still'),document.documentElement.className]).catch(()=>0),Date.now()-t)};
 const snap=async k=>{await p.screenshot({path:`/tmp/out/${n}_${k}.png`});console.log(n,k,await p.evaluate(()=>[scrollY,document.documentElement.scrollWidth,innerWidth]))};
 if(WHAT.includes('m')){await p.goto('http://localhost:8123/marble/',{waitUntil:'load'}); await p.waitForTimeout(1800); await snap('m0');
 for(const i of [1,2,3,4,5,6]){await p.evaluate(i=>{document.documentElement.style.scrollBehavior='auto';const a=document.querySelectorAll('#rail a')[i];a.click()},i);await p.waitForTimeout(i==5?5200:3600);await snap('m'+i);}
 console.log(n,'fps',await p.evaluate(()=>new Promise(r=>{let k=0,t0=performance.now();const f=t=>{k++;t-t0<1500?requestAnimationFrame(f):r(Math.round(k/1.5))};requestAnimationFrame(f)})));}
 if(WHAT.includes('p')){await p.goto('http://localhost:8123/popup/',{waitUntil:'load'});await p.waitForTimeout(2500);await snap('p0');
 for(const i of [1,2,3,4,5,6]){await p.click('#next');if(i===1){for(const q of [1,2,3]){await p.waitForTimeout(330);await snap('pt'+q)}}await p.waitForTimeout(3200);await snap('p'+i);}
 if(n==='pc'||n==='ls'){await p.click('.ch.on [data-open]')}else{await p.click('#mid')}await p.waitForTimeout(700);await snap('pd');await p.keyboard.press('Escape');await p.waitForTimeout(300);await p.click('#prev');await p.waitForTimeout(3000);await snap('pb');}
 await c.close();}
await b.close(); srv.close();
