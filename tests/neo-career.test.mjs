import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = name => fs.readFileSync(new URL('../docs/neo/' + name, import.meta.url),'utf8');
const {briefing,pcCandidates,sourceURL,filterCareer}=await import('data:text/javascript;base64,'+Buffer.from(read('career.js')).toString('base64'));
const {hub}=await import('data:text/javascript;base64,'+Buffer.from(read('core.js')).toString('base64'));
const NOW=Date.parse('2026-12-27T08:00:00+09:00'), dt=x=>new Date(x).toISOString();
const post=(o={})=>({co:'Example',title:'Data',url:'https://jobs.example.com/a',evidence_url:'https://jobs.example.com/a',
  status:'open',eligible:true,checked_at:dt(NOW),end:'2026-12-31',
  salary_basis:'fixed_annual',salary_min_krw:35000000,salary_evidence_url:'https://jobs.example.com/a',...o});
const snap=(rows,extra={})=>({v:1,generated_at:dt(NOW),policy:{min_annual_krw:30000000,preferred_annual_krw:35000000},postings:rows,...extra});
test('confirmed priority, floor, unknown and duplicates',()=>{
  const rows=briefing(snap([post({url:'https://jobs.example.com/b',salary_min_krw:30000000}),
    post(),post({url:'https://jobs.example.com/c',salary_min_krw:29999999}),
    post({url:'https://jobs.example.com/d',salary_basis:'unknown'}),post({title:'duplicate'})]),NOW).rows;
  assert.deepEqual(rows.map(x=>x.verification),['confirmed','confirmed','salary_unknown']);
  assert.deepEqual(rows.map(x=>x.salary_min_krw),[35000000,30000000,null]);
});
test('reject expired, closed, future and invalid links',()=>{
  for(const p of [post({status:'closed'}),post({eligible:false}),post({end:'2026-12-26'}),post({end:'2026-12-99'}),
    post({deadline_at:dt(NOW)}),post({checked_at:dt(NOW-31*3600000)}),post({checked_at:dt(NOW+600000)}),
    post({evidence_url:''}),post({url:'https://127.0.0.1/x'})]){
    assert.equal(briefing(snap([p]),NOW).rows.length,0);
  }
  assert.equal(sourceURL('https://user:secret@jobs.example.com/'),'');
  assert.equal(sourceURL('javascript:alert(1)'),'');
});
test('stale or policy-free feed is not verified; empty valid is distinct',()=>{
  assert.equal(briefing(snap([],{generated_at:dt(NOW-31*3600000)}),NOW),null);
  assert.equal(briefing(snap([],{policy:null}),NOW),null);
  assert.deepEqual(briefing(snap([]),NOW).rows,[]);
});
test('outdated PC candidate can never look confirmed',()=>{
  const old={...post(),verification:'confirmed',checked_at:dt(NOW-31*3600000)};
  assert.equal(pcCandidates([old],NOW)[0].verification,'unverified');
  assert.equal(pcCandidates([{...old,end:'2026-12-26'}],NOW).length,0);
});

test('phone reads only the private briefing branch without starting PC work',async()=>{
  const calls=[];
  const reply=(status,body)=>({ok:status<300,status,json:async()=>body});
  const data=snap([post()]);
  const gate=hub('fixture',async(url,opts)=>{calls.push([url,opts.method]);return url.endsWith('/neo-data')?reply(200,{private:true}):reply(200,data)});
  assert.deepEqual(await gate.career(),data);
  assert.deepEqual(calls.map(c=>[c[0].split('/neo-data')[1],c[1]]),[['','GET'],['/contents/latest.json?ref=career-briefing','GET']]);
  const unsafe=hub('fixture',async()=>reply(200,{private:false}));
  await assert.rejects(unsafe.career(),/비공개/);
});

test('search and status filters preserve verified priority and exact same-day deadlines',()=>{
  const data=snap([post({co:'Alpha', title:'Data Engineer',location:'Seoul',stacks:['Python'],deadline_at:dt(NOW+60000)}),
    post({co:'Beta',url:'https://jobs.example.com/b',salary_min_krw:30000000}),
    post({co:'Gamma',url:'https://jobs.example.com/c',salary_basis:'unknown'})]);
  const rows=briefing(data,NOW).rows;
  assert.equal(filterCareer(rows,'alpha python','preferred',NOW).length,1);
  assert.equal(filterCareer(rows,'','confirmed',NOW).length,2);
  assert.equal(filterCareer(rows,'','salary_unknown',NOW).length,1);
  assert.equal(filterCareer(rows,'no match','all',NOW).length,0);
  assert.equal(filterCareer(rows,'alpha','all',NOW+60000).length,0);
  assert.equal(pcCandidates(rows,NOW+60000).some(p=>p.co==='Alpha'),false);
  assert.equal(filterCareer(rows,'','soon',NOW).length,0);
});

test('the day is the one in Korea, also before nine in the morning',async()=>{
  const {today}=await import('../docs/neo/career.js');
  assert.equal(today(Date.parse('2026-12-27T17:30:00Z')),'2026-12-28');
  assert.equal(today(Date.parse('2026-12-27T14:59:00Z')),'2026-12-27');
});
