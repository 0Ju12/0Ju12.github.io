/* CS 기초 루틴: 순수 로직(cs-core)과 기록(S.cs)의 저장·병합·검증 */
const {test}=require('node:test');const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
function core(){const ctx=vm.createContext({Date,Object,Array,Number,String,JSON,Math});vm.runInContext(fs.readFileSync(path.join(root,'templates/interview/cs-core.js.j2'),'utf8'),ctx);return vm.runInContext('CS_CORE',ctx)}
function state(saved){const storage=new Map(saved?[['interview-app-v1',saved]]:[]);const ctx=vm.createContext({D:{},window:{addEventListener(){}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},toast(){},Date,Set,Number,JSON});vm.runInContext(fs.readFileSync(path.join(root,'templates/interview/state.js.j2'),'utf8'),ctx);return ctx}
const run=(c,s)=>vm.runInContext(s,c);
const CON=[{id:'a',area:'ds',title:'A'},{id:'b',area:'ds',title:'B'},{id:'c',area:'os',title:'C'},{id:'d',area:'os',title:'D'}];
const AREAS=[{id:'ds',name:'자료구조'},{id:'os',name:'운영체제'}];

test('queue puts weak diagnosis first, then mid, then undiagnosed, then known, keeping curriculum order',()=>{const C=core();
  const q=C.queue(CON,{a:{diag:'ok',ts:1},c:{diag:'weak',ts:1},d:{diag:'mid',ts:1}}).map(x=>x.id);
  assert.deepEqual(q,['c','d','b','a']);
  assert.deepEqual(C.queue(CON,{b:{first:'2026-12-20',ts:1}}).map(x=>x.id),['a','c','d'])});

test('pick continues an unfinished concept, then shows today\'s finished one, then the next in queue',()=>{const C=core(),day='2026-12-21';
  assert.equal(C.pick(CON,{},day).concept.id,'a');assert.equal(C.pick(CON,{},day).state,'new');
  const doing={c:{started:'2026-12-20',text:'쓰는 중',ts:5}};
  assert.deepEqual([C.pick(CON,doing,day).concept.id,C.pick(CON,doing,day).state],['c','doing']);
  const done={a:{first:day,ts:9},b:{first:'2026-12-20',ts:3}};
  assert.deepEqual([C.pick(CON,done,day).concept.id,C.pick(CON,done,day).state],['a','done']);
  const all={a:{first:'2026-12-01',ts:1},b:{first:'2026-12-02',ts:1},c:{first:'2026-12-03',ts:1},d:{first:'2026-12-04',ts:1}};
  assert.deepEqual([C.pick(CON,all,day).concept,C.pick(CON,all,day).state],[null,'all'])});

test('schedule follows 1·3·7·14·30 days for repeated "ok", resets on "again", and keeps one history entry per day',()=>{const C=core();let r={};const days=[];let day='2026-12-01';
  for(let i=0;i<6;i++){r=C.schedule(r,'ok',day);days.push(r.due);day=r.due}
  assert.deepEqual(days,['2026-12-02','2026-12-05','2026-12-12','2026-12-26','2027-01-25','2027-02-24']);
  assert.equal(r.b,5);assert.equal(r.first,'2026-12-01');assert.equal(r.n,6);
  const again=C.schedule(r,'again','2027-02-24');assert.deepEqual([again.b,again.due,again.rating],[0,'2027-02-25','again']);
  const mid=C.schedule({},'mid','2026-12-21');assert.deepEqual([mid.b,mid.due],[1,'2026-12-22']);
  const twice=C.schedule(C.schedule({},'mid','2026-12-21'),'ok','2026-12-21');assert.deepEqual([...twice.hist],['2026-12-21']);
  assert.equal(C.schedule({},'nonsense','2026-12-21').rating,'again')});

test('due, streak, weekDone and status read the records consistently',()=>{const C=core(),day='2026-12-21';
  const recs={a:{first:'2026-12-18',due:'2026-12-21',b:1,hist:['2026-12-19','2026-12-20','2026-12-21'],ts:1},b:{first:'2026-12-21',due:'2026-12-24',b:3,hist:['2026-12-21'],ts:2},c:{started:'2026-12-21',ts:3}};
  assert.deepEqual(C.due(CON,recs,day).map(x=>x.id),['a']);
  assert.equal(C.streak(recs,day),3);
  assert.equal(C.streak(recs,'2026-12-22'),3,'오늘 아직 안 했으면 어제부터 셈');
  assert.equal(C.streak(recs,'2026-12-23'),0);
  assert.equal(C.weekDone(recs,'2026-12-21'),1);
  assert.deepEqual(['a','b','c','d'].map(k=>C.status(recs[k],day)),['due','strong','doing','new'])});

test('area stats and markdown export include my paragraph and the reference summary',()=>{const C=core();
  const con=[{id:'a',area:'ds',title:'해시',one:'키를 위치로 바꿉니다.',points:['충돌 처리']},{id:'c',area:'os',title:'스레드',one:'흐름',points:[]}];
  const recs={a:{first:'2026-12-21',text:'내가 쓴 해시 정리',rating:'ok',due:'2026-12-22',b:1,diag:'weak',ts:1}};
  const st=C.areaStats(AREAS,con,recs);assert.deepEqual(st.map(x=>[x.id,x.total,x.done,x.weak]),[['ds',1,1,1],['os',1,0,0]]);
  const md=C.toMarkdown(AREAS,con,recs,'2026-12-21');assert.match(md,/내가 쓴 해시 정리/);assert.match(md,/키를 위치로 바꿉니다/);assert.match(md,/설명 가능/);assert.doesNotMatch(md,/스레드/)});

test('CS records survive backups, merge by timestamp, and older backups do not overwrite newer notes',()=>{const c=state();
  run(c,"S.cs['net-http-idem']={text:'새 정리',first:'2026-12-21',due:'2026-12-22',b:1,rating:'ok',n:1,hist:['2026-12-21'],ts:20};var old=JSON.parse(JSON.stringify(S));old.cs['net-http-idem']={text:'옛 정리',ts:10};mergeState(S,old)");
  assert.equal(run(c,"S.cs['net-http-idem'].text"),'새 정리');
  run(c,"var restored=blank();mergeState(restored,JSON.parse(JSON.stringify(S)))");assert.equal(run(c,"restored.cs['net-http-idem'].due"),'2026-12-22');
  run(c,"mergeState(S,{v:1,q:{},cs:{'db-acid':{diag:'weak',ts:30}}})");assert.equal(run(c,"S.cs['db-acid'].diag"),'weak');
  run(c,"var legacy={v:1,q:{}};mergeState(S,legacy)");assert.equal(run(c,"Object.keys(S.cs).length"),2,'cs 가 없는 예전 백업도 받아 줌')});

test('saved CS records load again on the next visit without triggering recovery',()=>{const first=state();
  run(first,"S.memo.q1='다른 기록';S.cs['net-dns']={diag:'weak',text:'내 정리',started:'2026-12-20',first:'2026-12-21',last:'2026-12-21',due:'2026-12-22',spoke:'2026-12-21',b:1,n:1,quiz:1,rating:'ok',hist:['2026-12-21'],ts:20}");
  const next=state(run(first,'JSON.stringify(S)'));
  assert.equal(run(next,'storageNeedsRecovery'),false);assert.equal(run(next,"S.cs['net-dns'].text"),'내 정리');assert.equal(run(next,'S.memo.q1'),'다른 기록')});

test('malformed CS records are rejected atomically',()=>{const c=state();run(c,"S.cs.a={text:'keep',ts:1};var before=JSON.stringify(S)");
  for(const bad of ["{x:{text:'t'}}","{'Bad Id':{ts:1}}","{a:{ts:2,diag:'maybe'}}","{a:{ts:2,due:'tomorrow'}}","{a:{ts:2,b:9}}","{a:{ts:2,hist:['2026-12-21','x']}}","{a:{ts:2,text:42}}","{a:{ts:2,quiz:2}}"]){
    assert.throws(()=>run(c,"mergeState(S,{v:1,q:{},cs:"+bad+"})"),undefined,bad)}
  assert.equal(run(c,'JSON.stringify(S)===before'),true)});
