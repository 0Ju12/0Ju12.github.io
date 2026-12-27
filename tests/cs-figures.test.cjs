/* CS 그림: 개념 자료와 이어지는지, 휴대폰에서 읽히는지, 그림 속 숫자가 계산과 같은지 */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const FIG=new Function(read('templates/interview/cs-figures.js.j2')+';return CS_FIG')();
const used=[...read('data/cs_routine.yaml').matchAll(/^    fig: \{ id: (\w+), from: "([^"]+)" \}$/gm)];
const each=f=>{for(const [id,fig] of Object.entries(FIG.figures))fig.steps.forEach((s,i)=>f(id,i,s,fig))};

test('모든 그림이 개념 하나와 이어지고, 이름이 틀린 그림은 없음',()=>{
 assert.deepEqual(used.map(m=>m[1]).sort(),Object.keys(FIG.figures).sort());
 assert.equal(FIG.html({id:'x'}),'');assert.match(FIG.html({fig:{id:'tcp',from:'<b>'}}),/&lt;b&gt;/);
});
test('글자는 14 이상이고 폭 360 안에 들어감',()=>each((id,i,s,fig)=>{
 for(const n of s.n?[10,100,1000,10000,100000]:[undefined])for(const m of FIG.svg(id,i,n).matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="(\d+)" text-anchor="(\w+)"[^>]*>([^<]*)</g)){
  const [,x,y,z,a,t]=m,w=[...t].reduce((v,c)=>v+(/[가-힣]/.test(c)?.9:c===' '?.28:.6),0)*z,left=a==='start'?+x:a==='end'?x-w:x-w/2;
  assert(+z>=14,`${id} ${i+1}단계 글자가 작음: ${t}`);assert(left>=0&&left+w<=362,`${id} ${i+1}단계 글자가 넘침: ${t}`);assert(+y<=fig.h-4,`${id} ${i+1}단계 아래로 넘침: ${t}`)}
 assert.doesNotMatch(FIG.svg(id,i),/NaN|undefined/);assert(s.cap.length<=90)}));
test('그림과 설명의 숫자가 계산과 같음',()=>{
 const c=FIG.calc,at=n=>Object.fromEntries(c.ops(n));
 assert.equal(c.pages(1e6,100),10000);assert.equal(c.height(1e6,200),3);assert.equal(c.height(200,200),1);
 assert.equal(at(1e5)['O(n²)'],1e10);assert.equal(c.seconds(1e10),100);assert(at(1e3)['O(n²)']<1e8);assert(at(1e5)['O(n log n)']<1e8);
 assert(Math.abs(1e6*Math.log2(1000)-1e7)<1e5);
});
