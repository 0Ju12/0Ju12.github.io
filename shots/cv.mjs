import { chromium } from 'playwright'; import fs from 'fs'; import path from 'path'; import http from 'http';
const root=path.resolve('docs');const T={'.js':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
const s=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end()}r.setHeader('content-type',T[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f))}).listen(8123);
fs.mkdirSync('/tmp/out',{recursive:true});const b=await chromium.launch();
for(const [n,w,h] of [['pc',1280,1000],['ph',390,844]]){const p=await b.newPage({viewport:{width:w,height:h}});
 await p.goto('http://localhost:8123/career.html');await p.waitForTimeout(800);await p.screenshot({path:`/tmp/out/cv_${n}.png`,fullPage:true});console.log('W career',n,await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]));
 await p.goto('http://localhost:8123/index.html');await p.waitForTimeout(1500);await p.screenshot({path:`/tmp/out/home_${n}.png`});
 const l=p.locator('.cta a',{hasText:/^이력서$/}).first();console.log('T home link',await l.getAttribute('href'));await l.click();await p.waitForTimeout(500);console.log('T after click',p.url());
 await p.goto('http://localhost:8123/cv.html');await p.waitForTimeout(500);await p.screenshot({path:`/tmp/out/lock_${n}.png`});await p.close()}
await b.close();s.close();
