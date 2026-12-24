const {chromium}=require('playwright');const fs=require('fs');fs.mkdirSync('/tmp/look',{recursive:true});
(async()=>{const b=await chromium.launch();
for(const [n,w,h] of [['pc',1280,900],['phone',390,844]]){
 const p=await b.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});
 for(const l of ['','-en']){
  await p.goto('file://'+process.cwd()+'/docs/projects/adult-lab'+l+'.html',{waitUntil:'networkidle'});await p.evaluate(()=>document.querySelectorAll('img').forEach(i=>i.loading='eager'));await p.waitForTimeout(800);
  await p.screenshot({path:`/tmp/look/page${l}-${n}.jpg`,fullPage:true,type:'jpeg',quality:60});
  await p.goto('file://'+process.cwd()+'/docs/'+(l?'en':'index')+'.html',{waitUntil:'networkidle'});
  await p.evaluate(()=>{const t=document.getElementById('tab-llm');if(t)t.click();document.querySelectorAll('img').forEach(i=>i.loading='eager')});await p.waitForTimeout(900);
  for(let y=0;y<9000;y+=500){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(80)}const e=await p.$('#work');await e.screenshot({path:`/tmp/look/main${l}-${n}.jpg`,type:'jpeg',quality:60});
 }}
await b.close()})();
