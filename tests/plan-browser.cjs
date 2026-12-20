/* 진단 실행 계획(#/plan): 지원 보드 단계 날짜 → 월 지원 수·서류 통과율, 피드백·CS·고정 블록·2주 점검 저장과 병합 */
const assert=require('node:assert/strict'),fs=require('node:fs');
module.exports=async function(page){
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('interview-app-v1')));
 const go=async h=>{await page.evaluate(x=>location.hash=x,h);await page.waitForFunction(x=>location.hash===x,h)};
 const app=()=>page.locator('#app').innerText();
 const today=await page.evaluate(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')});
 await go('#/plan');await page.waitForSelector('.plan-kpis');
 assert((await app()).includes('진단 기준점'));assert((await app()).includes('검증 지원 횟수'));
 assert(await page.locator('#subnav a.on[href="#/plan"]').count()===1);
 const before=(await state()).board.length;
 await go('#/board');await page.locator('#bname').fill('계획 검증 기업');await page.locator('#badd').click();
 const card=page.locator('.ki',{hasText:'계획 검증 기업'});await card.locator('[data-bmv][data-d="1"]').click();
 let s=await state(),job=s.board.find(j=>j.name==='계획 검증 기업');assert.equal(s.board.length,before+1);assert.equal(job.stage,'doc');assert.equal(job.hist.doc,today);
 assert((await page.locator('.ki',{hasText:'계획 검증 기업'}).innerText()).includes('제출'));
 await go('#/plan');await page.waitForSelector('.plan-kpis');assert((await page.locator('.plan-kpi').first().innerText()).startsWith('1'));
 await go('#/board');await page.locator('.ki',{hasText:'계획 검증 기업'}).locator('[data-bmv][data-d="1"]').click();
 await go('#/plan');await page.waitForSelector('.plan-kpis');assert((await page.locator('.plan-kpi').nth(1).innerText()).includes('100%'));
 // 되돌리면 통과 기록이 지워지고 다시 결과 대기로
 await go('#/board');await page.locator('.ki',{hasText:'계획 검증 기업'}).locator('[data-bmv][data-d="-1"]').click();s=await state();job=s.board.find(j=>j.name==='계획 검증 기업');assert.equal(job.hist.test,undefined);assert.equal(job.hist.doc,today);
 await go('#/plan');await page.waitForSelector('[data-plan-hour="1"]');await page.locator('[data-plan-hour="1"]').click();await page.locator('[data-plan-hour="1"]').click();
 s=await state();assert.equal(Object.values(s.week).reduce((n,w)=>n+(w.hours||0),0)>=2,true);
 // CS 한 문단: 키워드 절반 이상 + 80자 이상이면 정리 완료
 await go('#/plan/cs');await page.waitForSelector('[data-cs]');const first=page.locator('.plan-cs').first();
 await first.locator('[data-cs]').fill('프로세스는 메모리를 공유하지 않고 스레드는 같은 프로세스 안에서 힙을 공유하며 스택만 따로 가집니다. 그래서 스레드는 경쟁 조건이 생기면 동기화가 필요합니다. 파이썬은 GIL 때문에 계산은 프로세스로 나눕니다.');
 await first.locator('[data-cs-said]').check();await page.waitForSelector('.plan-cs.done');assert((await state()).plan['cs:proc'].said,true);
 assert((await page.locator('.plan-cs').first().innerText()).includes('정리 완료'));
 // 피드백 3줄(상담) → 2주차 상담 할 일이 자동 확인, 반영 표시 → 반영 할 일 확인
 await go('#/plan/feedback');await page.waitForSelector('#fb-new');await page.locator('#fb-src').selectOption('SSAFY 취업 상담');
 const items=page.locator('[data-fb-item]');await items.nth(0).fill('핵심 성과를 첫 문단에');await items.nth(1).fill('지원 직무와 경험 연결');await items.nth(2).fill('문장 줄이기');
 await page.locator('#fb-where').fill('검증 자소서 1번');await page.locator('#fb-new button').click();await page.waitForSelector('[data-fb-applied]');
 await page.locator('[data-fb-applied]').first().check();await page.waitForSelector('.plan-fb.done');
 await go('#/plan');await page.waitForSelector('[data-plan-task="w2-consult"]');assert(await page.locator('[data-plan-task="w2-consult"]').isChecked());assert(await page.locator('[data-plan-task="w2-reflect"]').isChecked());assert(await page.locator('[data-plan-task="w2-consult"]').isDisabled());
 // 손으로 체크한 할 일은 저장·새로고침 뒤에도 유지
 await page.locator('[data-plan-task="w1-pick"]').check();await page.reload();await page.waitForSelector('[data-plan-task="w1-pick"]');assert(await page.locator('[data-plan-task="w1-pick"]').isChecked());
 // 지운 피드백은 화면에서 사라지고 지움 표시(tombstone)로 남음 — 병합은 interview.test.cjs 에서 확인
 await go('#/plan/feedback');await page.waitForSelector('[data-fb-del]');page.once('dialog',d=>d.accept());await page.locator('[data-fb-del]').first().click();await page.waitForFunction(()=>!document.querySelector('[data-fb-del]'));
 assert(Object.entries((await state()).plan).some(([k,v])=>k.startsWith('fb:')&&v.del===true));
 // 고정 블록 → 매주 반복 .ics
 await go('#/plan/time');await page.waitForSelector('#cal-form');await page.locator('#cal-len').fill('3');
 const dl=page.waitForEvent('download');await page.locator('#cal-form button').click();const file=await dl;const ics=fs.readFileSync(await file.path(),'utf8');
 assert(ics.includes('RRULE:FREQ=WEEKLY;COUNT=8'));assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,3);assert(/DTSTART:\d{8}T200000/.test(ics));assert(/DTEND:\d{8}T230000/.test(ics));
 assert.deepEqual((await state()).plan.cal.days,['TU','TH','SA']);
 // 2주 재점검 스냅샷
 await go('#/plan/check');await page.waitForSelector('#chk-save');await page.locator('#chk-focus').fill('서류 지원 — 매주 화요일 2곳');await page.locator('#chk-save').click();
 await page.waitForFunction(t=>JSON.parse(localStorage.getItem('interview-app-v1')).plan['chk:'+t],today);const chk=(await state()).plan['chk:'+today];assert.equal(chk.m.applied>=1,true);assert.equal(chk.focus,'서류 지원 — 매주 화요일 2곳');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 await go('#/');await page.waitForSelector('#plan-home');assert((await page.locator('#plan-home').innerText()).includes('이번 주 준비'));
 await go('#/plan');await page.waitForSelector('.plan-kpis');await page.evaluate(()=>window.scrollTo(0,0));
 await page.screenshot({path:require('path').resolve(__dirname,'../work/interview-fixture/plan-'+page.viewportSize().width+'.png'),fullPage:true});
 return 14;
};
