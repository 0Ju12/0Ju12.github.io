/* 첫 화면의 3D 관제실 팝업: 여닫기, 뒤로 가기, Esc, 보던 자리, 옛 주소. 3D 를 못 그리는 곳에서도 돌게 정지 그림 상태로 봄 */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../docs'),T={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml'};
const server=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));if(f.startsWith(root)&&fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!f.startsWith(root)||!fs.existsSync(f)){r.statusCode=404;return r.end()}r.setHeader('Content-Type',T[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f))});
(async()=>{await new Promise(r=>server.listen(0,r));const base=`http://127.0.0.1:${server.address().port}/`,b=await chromium.launch({args:['--no-sandbox']});let n=0;const ok=(v,m)=>{assert(v,m);n++};
 for(const [name,w,h] of [['desktop',1280,800],['mobile',390,844]]){
  const c=await b.newContext({viewport:{width:w,height:h},hasTouch:w<500,isMobile:w<500,reducedMotion:'reduce',serviceWorkers:'block'});await c.route(u=>!u.href.startsWith(base),r=>r.abort());
  const p=await c.newPage(),errs=[],asked=[];p.on('pageerror',e=>errs.push(e.message));p.on('request',q=>asked.push(q.url()));
  const isOpen=()=>p.evaluate(()=>document.getElementById('room').open),closed=()=>p.waitForFunction(()=>!document.getElementById('room').open&&!document.querySelector('#room iframe')),url=()=>p.url().slice(base.length);
  const inner=async()=>{await p.waitForSelector('#room[open] iframe');const f=await(await p.$('#room iframe')).contentFrame();await f.waitForSelector('#gauge button',{state:'attached'});await f.waitForFunction(()=>document.querySelector('#still')||document.querySelector('#gl.on'));return f};
  const inHash=f=>f.evaluate(()=>location.hash);
  await p.goto(base);ok(await p.locator('#work .th').count()===4,'portfolio is the first page');ok(!asked.some(u=>/control\/(app|day|still)/.test(u)),name+': room files wait for the popup');
  await p.locator('.roomwin').scrollIntoViewIfNeeded();const y=await p.evaluate(()=>scrollY);
  await p.click('.roomwin');let f=await inner();ok(url()==='#room','address');
  await f.locator('#gauge button',{hasText:'네오'}).click();await f.waitForFunction(()=>location.hash==='#neo');await f.locator('.more').click();await f.waitForFunction(()=>document.querySelector('#sheet').classList.contains('on'));
  await p.evaluate(()=>history.back());await f.waitForFunction(()=>!document.querySelector('#sheet').classList.contains('on'));ok(await isOpen()&&await inHash(f)==='#neo',name+': back closes one layer');
  await p.click('#room-x');await closed();ok(url()===''&&Math.abs(await p.evaluate(()=>scrollY)-y)<3,name+': close returns to the same place');
  await p.click('.roomwin');f=await inner();await p.evaluate(()=>history.back());await closed();ok(url()==='',name+': back closes the popup');
  await p.click('.roomwin');f=await inner();await f.locator('#gauge button',{hasText:'지구본'}).click();await f.waitForSelector('#globe.on iframe');await f.locator('#globe [data-shut]').click();await f.waitForFunction(()=>!document.querySelector('#globe').classList.contains('on'));
  await f.locator('body').press('Escape');await closed();ok(url()==='',name+': escape');
  await p.goto(base+'#neo-more');f=await inner();ok(await inHash(f)==='#neo-more',name+': old address opens its screen');await p.click('#room-x');await closed();
  await p.goto(base+'control/#all');f=await inner();ok(await inHash(f)==='#all',name+': old room address');
  await f.locator('#all a',{hasText:'포트폴리오 첫 화면'}).click();await closed();ok(!/room/.test(p.url()),name+': portfolio link closes');
  await p.goto(base+'onepage.html?role=ai#work');await p.waitForSelector('body.role-ai');ok(/\/\?role=ai#work$/.test(p.url())&&!await isOpen(),name+': one-page address');
  await p.goto(base+'#room');f=await inner();await f.locator('#gauge button',{hasText:'네오'}).click();await f.waitForFunction(()=>location.hash==='#neo');await f.locator('.more').click();await f.locator('#sheet a',{hasText:'구조와 자세한 과정'}).click();await p.waitForURL(/projects\/neo\.html$/);
  await p.evaluate(()=>history.back());f=await inner();ok(/^#neo/.test(await inHash(f)),name+': coming back from a project');await p.click('#room-x');await closed();
  await p.goto(base+'#work');await p.evaluate(()=>document.querySelector('.roomwin').click());await inner();await p.evaluate(()=>{const x=document.querySelector('#room-x');x.click();x.click();document.querySelector('#room').dispatchEvent(new Event('close'))});await closed();await p.waitForTimeout(900);ok(url()==='#work',name+': closing twice stays on the page');
  await p.evaluate(()=>{const a=document.querySelector('.roomwin');addEventListener('popstate',()=>setTimeout(()=>a.click()),{once:true});a.click();document.querySelector('#room-x').click()});await p.waitForTimeout(1000);ok(await isOpen(),name+': reopening at once stays open');await p.click('#room-x');await closed();
  await p.goto(base+'room.html');await p.waitForSelector('#gauge button');ok(await p.locator('#home').isVisible(),name+': room opens alone');
  assert.deepEqual(errs,[],name);await c.close();
 }
 await b.close();server.close();console.log(`PASS: ${n} room popup checks on desktop and mobile.`)})().catch(e=>{console.error(e);process.exit(1)});
