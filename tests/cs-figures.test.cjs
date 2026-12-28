/* CS 그림: 개념 40개와 하나씩 이어지는지, 휴대폰에서 읽히는지(크기·넘침·겹침), 그림 속 숫자가 계산과 같은지 */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const parts=[...read('templates/interview.html.j2').matchAll(/include '(interview\/(?:cs|deep)-figures[\w-]*\.js\.j2)'/g)].map(m=>'templates/'+m[1]);
const FIG=new Function(parts.map(read).join('\n')+';return CS_FIG')();
const yaml=read('data/cs_routine.yaml'),used=[...yaml.matchAll(/^    fig: \{ id: (\w+), from: "([^"]+)" \}$/gm)];
const DEEP=new Set([...read('data/interview_deep.yaml').matchAll(/^      - \{ id: ([\w-]+),/gm)].map(m=>m[1]));
const width=(t,z)=>[...t].reduce((v,c)=>v+(/[가-힣]/.test(c)?.9:/[A-Z]/.test(c)?.68:c===' '?.28:.58),0)*z;
const texts=svg=>[...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="(\d+)" text-anchor="(\w+)"[^>]*>([^<]*)</g)].map(([,x,y,z,a,t])=>{const w=width(t.replace(/&\w+;/g,'x'),+z),l=a==='start'?+x:a==='end'?x-w:x-w/2;return {t,z:+z,l,r:l+w,y:+y}});
const each=f=>{for(const [id,fig] of Object.entries(FIG.figures))fig.steps.forEach((s,i)=>{for(const n of s.n?[10,100,1000,10000,100000]:[undefined])f(`${id} ${i+1}번째`,FIG.svg(id,i,n),s,fig)})};

test('개념 40개마다 그림이 하나씩 있고, 이름이 틀린 그림은 없음',()=>{
 assert.equal(used.length,(yaml.match(/^  - id: /gm)||[]).length);
 assert.deepEqual(used.map(m=>m[1]).sort(),Object.keys(FIG.figures).filter(id=>!DEEP.has(id)).sort());
 assert(used.every(m=>m[2].startsWith('비유: ')));
 assert.equal(FIG.html({id:'x'}),'');assert.match(FIG.html({fig:{id:'tcp',from:'<b>'}}),/&lt;b&gt;/);
});
test('심화 면접 19개도 그림이 하나씩 있음',()=>{assert.equal(DEEP.size,19);for(const id of DEEP)assert.equal(FIG.figures[id]?.steps.length,3,id)});
test('장면은 3~4개, 설명은 두세 문장, 이음표 없음',()=>each((at,svg,s,fig)=>{
 assert([3,4].includes(fig.steps.length),at);assert(s.cap.length<=70,`${at} 설명이 김(${s.cap.length}): ${s.cap}`);assert.doesNotMatch(s.cap,/[—–]/);
 assert.doesNotMatch(svg,/NaN|undefined|null/,at);
}));
test('글자는 14 이상이고, 폭 360 안에 있고, 서로 겹치지 않음',()=>each((at,svg,s,fig)=>{
 const a=texts(svg);assert(a.length,at);
 for(const t of a){assert(t.z>=14,`${at} 글자가 작음: ${t.t}`);assert(t.l>=4&&t.r<=357,`${at} 글자가 넘침: ${t.t}`);assert(t.y<=fig.h-4,`${at} 아래로 넘침: ${t.t}`)}
 a.forEach((p,i)=>a.slice(i+1).forEach(q=>{const up=p.y<q.y?p:q,dn=up===p?q:p;assert(!(p.l<q.r-1&&q.l<p.r-1&&dn.y-dn.z*.8<up.y+2),`${at} 글자가 겹침: ${p.t} / ${q.t}`)}));
}));
test('상자 안 글자는 상자보다 넓지 않음',()=>each((at,svg)=>{
 for(const m of svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"[^>]*>((?:<text [^>]*>[^<]*<\/text>)+)/g)){
  const [x,y,w,h]=[+m[1],+m[2],+m[3],+m[4]];for(const t of texts(m[5]))if(t.y>y&&t.y<y+h&&t.l<x+w&&t.r>x&&Math.abs((t.l+t.r)/2-x-w/2)<1)assert(t.r-t.l<=w-4,`${at} 상자보다 넓음: ${t.t}`)}
}));
test('쓰는 색은 모두 화면에 정의돼 있음',()=>{const css=read('templates/interview.html.j2');each((at,svg)=>{for(const m of svg.matchAll(/class="([fblh]-[\w-]+)/g))assert(css.includes('.'+m[1]+'{'),`${at} 색 없음: ${m[1]}`)})});
test('그림과 설명의 숫자가 계산과 같음',()=>{
 const c=FIG.calc;assert.equal(c.half(8),3);assert.equal(c.half(1e5),17);assert.equal(c.seconds(1e10),100);
 assert.equal(c.pages(1e6,100),10000);assert.equal(c.height(1e6,200),3);assert.equal(c.height(200,200),1);
 assert.equal(c.waits([5,1,1]),11);assert.equal(c.waits([1,1,5]),3);assert.deepEqual(c.steps(4),[1,2,3,5]);
 const s=c.scores(6,2,4);assert.equal(s.p,.75);assert.equal(s.r,.6);assert(Math.abs(s.f1-2/3)<1e-9);
});
