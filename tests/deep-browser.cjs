/* 심화 면접(#/deep): 그림 → 답 → 꼬리 질문 → 평가 → 다시 볼 목록. 답변 예시는 만든 자료. */
const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async function(page){
 const width=page.viewportSize().width,shot=n=>page.screenshot({path:path.resolve(__dirname,'../work/interview-fixture/'+n+'-'+width+'.png'),fullPage:true});
 const go=async(h,sel)=>{await page.evaluate(x=>location.hash=x,h);await page.waitForSelector(sel)};
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('interview-app-v1')));
 const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'심화 면접 화면이 가로로 넘침');
 const before=(await state()).defense||{};
 await go('#/deep','.deep-i');assert.equal(await page.locator('.deep-i').count(),19);
 await page.locator('.deep-t summary').first().click();await fits();await shot('deep-home');
 await go('#/deep/dp-split','#dv-answer');await fits();
 assert.equal(await page.locator('.cs-fn[hidden]').evaluateAll(x=>x.filter(e=>e.offsetParent).length),0,'쓰지 않는 사람 수 조절이 보임');
 await page.locator('#dv-answer').fill('과거로 배우고 미래로 시험했습니다.');assert.equal(await page.locator('#dv-compare').isVisible(),false);
 await page.locator('#dv-show').click();assert((await page.locator('#dv-compare').innerText()).includes('검증용 답변 예시'));
 await page.locator('[data-more]').first().click();assert.equal(await page.locator('.deep-tail').count(),2);await page.locator('.deep-tail textarea').last().fill('둘째 답');
 await page.locator('[data-rate="0"]').click();await fits();await shot('deep-item');
 const s=await state();assert.equal(s.defense['deep-dp-split:0'].rating,'근거 보강 필요');assert.equal(s.defense['deep-dp-split:2'].answer,'둘째 답');
 for(const k of Object.keys(before))assert.deepEqual(s.defense[k],before[k]);
 await page.reload();await page.waitForSelector('#dv-answer');assert.equal(await page.locator('#dv-answer').inputValue(),'과거로 배우고 미래로 시험했습니다.');
 return 14;
};
