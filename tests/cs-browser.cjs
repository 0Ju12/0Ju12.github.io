/* CS 기초 루틴(#/cs): 진단 → 쓰기 → 비교 → 60초 → 녹음 → 확인 문제 → 자기평가 → 내려받기 → 복습 → 홈 카드 */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async function(page){
 const width=page.viewportSize().width,shot=n=>page.screenshot({path:path.resolve(__dirname,'../work/interview-fixture/'+n+'-'+width+'.png'),fullPage:true});
 const rec=id=>page.evaluate(k=>JSON.parse(localStorage.getItem('interview-app-v1')).cs[k]||{},id);
 const go=async(h,sel)=>{await page.evaluate(x=>location.hash=x,h);await page.waitForFunction(x=>location.hash===x,h);await page.waitForSelector(sel)};
 const day=n=>page.evaluate(n=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},n);
 const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'CS 화면이 가로로 넘침');
 const today=await day(0),text='DNS는 도메인 이름을 IP 주소로 바꿔 주는 분산 시스템입니다.';let checks=0;

 // 처음에는 커리큘럼 첫 개념, '모름'으로 진단하면 그 개념이 먼저 나옴
 await go('#/cs','[data-cs="ds-bigo"]');await fits();
 await go('#/cs/diag','[data-diag="net-dns"][data-v="weak"]');await fits();await page.locator('[data-diag="net-dns"][data-v="weak"]').click();
 assert.equal((await rec('net-dns')).diag,'weak');assert.equal(await page.locator('[data-diag="net-dns"][data-v="weak"]').getAttribute('aria-pressed'),'true');
 await go('#/cs','[data-cs="net-dns"]');await fits();checks+=6;

 // 쓰기는 바로 저장되고, 기준 정리를 펼치면 버튼은 사라짐
 await page.locator('#cs-text').fill(text);assert.equal((await rec('net-dns')).text,text);assert.equal((await rec('net-dns')).started,today);
 assert.equal(await page.locator('#cs-ref').isVisible(),false);await page.locator('#cs-reveal').click();
 assert.equal(await page.locator('#cs-ref').isVisible(),true);assert.equal(await page.locator('#cs-reveal').isVisible(),false);checks+=5;

 // 60초가 끝나면 0에서 멈추고 '소리 내어 설명'이 표시됨 (시계만 앞으로 돌림)
 await page.locator('#cs-timer').click();await page.evaluate(()=>{window.__realNow=Date.now;Date.now=()=>window.__realNow.call(Date)+61000});
 await page.waitForFunction(()=>document.querySelector('#cs-spoke').checked);await page.evaluate(()=>{Date.now=window.__realNow});
 assert.equal(await page.locator('#cs-clock').innerText(),'0');assert.equal((await rec('net-dns')).spoke,today);checks+=2;

 // 녹음: 가짜 마이크로 시작·종료하면 바로 들을 수 있고 마이크가 꺼짐
 await page.evaluate(()=>{window.__micOpen=0;Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:()=>{window.__micOpen++;return Promise.resolve({getTracks:()=>[{stop(){window.__micOpen--}}]})}}});
  window.MediaRecorder=class{constructor(){this.state='inactive';this.mimeType='audio/webm'}start(){this.state='recording'}stop(){this.state='inactive';setTimeout(()=>{this.ondataavailable({data:new Blob(['x'])});this.onstop()},0)}}});
 await page.locator('#cs-rec').click();await page.waitForFunction(()=>!document.querySelector('#cs-rec-stop').disabled);assert.equal(await page.evaluate(()=>window.__micOpen),1);
 await page.locator('#cs-rec-stop').click();await page.waitForSelector('#cs-audio audio');assert.equal(await page.evaluate(()=>window.__micOpen),0);checks+=2;

 // 확인 문제: 오답이면 정답을 알려 주고 다시 풀 수 있음
 const answer=await page.evaluate(()=>JSON.parse(document.getElementById('data').textContent).cs.concepts.find(c=>c.id==='net-dns').check.a);
 await page.locator('[name="cs-q"][value="'+(answer+1)%4+'"]').check();await page.locator('#cs-check').click();assert((await page.locator('#cs-qr').innerText()).startsWith('오답'));assert.equal((await rec('net-dns')).quiz,0);
 await page.locator('[name="cs-q"][value="'+answer+'"]').check();await page.locator('#cs-check').click();assert((await page.locator('#cs-qr').innerText()).startsWith('정답'));assert.equal((await rec('net-dns')).quiz,1);await shot('cs-today');checks+=4;

 // 타이머와 녹음이 도는 중에 평가해도 둘 다 멈추고 오늘 완료로 넘어감 (남아 있으면 페이지 오류가 남)
 await page.locator('#cs-timer').click();await page.locator('#cs-rec').click();await page.waitForFunction(()=>!document.querySelector('#cs-rec-stop').disabled);
 await page.locator('[data-rate="ok"]').click();await page.waitForSelector('.cs-done');await page.waitForFunction(()=>window.__micOpen===0);await page.waitForTimeout(350);
 let r=await rec('net-dns');assert.equal(r.first,today);assert.equal(r.due,await day(1));assert.equal(r.b,1);assert.equal(r.text,text);assert.equal(await page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('interview-app-v1')).week).reduce((n,w)=>n+(w.cs||0),0)),1);checks+=6;

 // 새로고침해도 남고, 노트 파일에는 내 문단과 기준 정리가 함께 담김
 await page.reload();await page.waitForSelector('.cs-done');assert.equal((await rec('net-dns')).text,text);
 await go('#/cs/list','#cs-export');await fits();const dl=page.waitForEvent('download');await page.locator('#cs-export').click();const file=await dl;
 assert.equal(file.suggestedFilename(),'CS노트_'+today+'.md');const md=fs.readFileSync(await file.path(),'utf8');assert(md.includes('### DNS')&&md.includes(text)&&md.includes('설명 가능'));checks+=4;

 // 복습 차례가 되면 내 정리를 펼쳐 보고 다시 평가, 간격이 3일로 늘어남
 await page.evaluate(d=>{const s=JSON.parse(localStorage.getItem('interview-app-v1'));s.cs['net-dns'].due=d;s.cs['net-dns'].ts++;localStorage.setItem('interview-app-v1',JSON.stringify(s))},today);await page.reload();
 await go('#/cs/review','#cs-rv-show');await fits();assert.equal(await page.locator('#cs-rv').isVisible(),false);await page.locator('#cs-rv-show').click();
 assert.equal(await page.locator('#cs-rv-show').isVisible(),false);assert((await page.locator('#cs-rv').innerText()).includes(text));await shot('cs-review');
 await page.locator('[data-rv="ok"]').click();await page.waitForFunction(()=>!document.querySelector('[data-rv]'));r=await rec('net-dns');assert.equal(r.b,2);assert.equal(r.due,await day(3));checks+=6;

 // 홈: CS 카드가 접힌 목록 밖, 추천 바로 아래에 보임
 await go('#/','.cs-home-main');assert.equal(await page.evaluate(()=>document.querySelector('.cs-home-main').previousElementSibling.id),'next-actions');
 assert(!(await page.evaluate(()=>!!document.querySelector('.cs-home-main').closest('details'))));assert((await page.locator('.cs-home-main').innerText()).includes('오늘 완료 · DNS'));await fits();checks+=4;
 return checks;
};
