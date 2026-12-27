// Read-only, public-job metadata from the private account's daily briefing.
// Salary policy is received from the private document, not published in website source.
const HOUR = 3600000, MAX_AGE = 30 * HOUR, SKEW = 5 * 60000;
const day = ms => new Date(ms + 9 * HOUR).toISOString().slice(0,10);
// The day in Korea, also between midnight and nine when UTC still has yesterday.
export const today = (now=Date.now()) => day(now);
const stamp = value => typeof value === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(value) ? Date.parse(value) : NaN;
const safeDate = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(Date.parse(value)).toISOString().slice(0,10) === value;
const money = x => Number.isSafeInteger(x) && x > 0 && x <= 1000000000;
const clean = (x,n) => typeof x === 'string' ? x.trim().replace(/\s+/g,' ').slice(0,n) : '';
export function sourceURL(value) {
  if(typeof value !== 'string'||value.length>1200||/\s/.test(value))return '';
  try {
    const u=new URL(value), h=u.hostname.toLowerCase();
    if(u.protocol!=='https:'||u.username||u.password||!h.includes('.')||h.endsWith('.local')||h.endsWith('.internal')||/^[\d.]+$/.test(h)||h.startsWith('['))return '';
    return u.href;
  } catch {return ''}
}
export const wonLabel = n => '연 '+Math.floor(n/10000).toLocaleString('ko-KR')+'만 원 이상';
export const kstTime = value => {
  const t=typeof value==='number'?value:stamp(value);
  if(!Number.isFinite(t))return '';
  return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(t));
};
const fresh = (t,now) => Number.isFinite(t)&&t>=now-MAX_AGE&&t<=now+SKEW;

export function briefing(data, now=Date.now()){
  if(!data||data.v!==1||!Array.isArray(data.postings)||data.postings.length>60)return null;
  const at=stamp(data.generated_at), policy=data.policy;
  if(!fresh(at,now)||!policy||!money(policy.min_annual_krw)||!money(policy.preferred_annual_krw)||policy.preferred_annual_krw<policy.min_annual_krw)return null;
  const seen=new Set(), rows=[];
  for(const p of data.postings){
    if(!p||typeof p!=='object'||p.status!=='open'||p.eligible!==true)continue;
    const checked=stamp(p.checked_at);
    if(!fresh(checked,now)||checked>at+SKEW)continue;
    if(p.end&&(!safeDate(p.end)||p.end<day(now)))continue;
    if(p.deadline_at&&(!Number.isFinite(stamp(p.deadline_at))||stamp(p.deadline_at)<=now))continue;
    const link=sourceURL(p.url), evidence=sourceURL(p.evidence_url), co=clean(p.co,60), title=clean(p.title,120);
    if(!link||!evidence||!co||!title)continue;
    const salaryEvidence=sourceURL(p.salary_evidence_url),
      known=money(p.salary_min_krw)&&p.salary_basis==='fixed_annual'&&Boolean(salaryEvidence);
    if(known&&p.salary_min_krw<policy.min_annual_krw)continue;
    const key=link.split('#')[0];
    if(seen.has(key))continue; seen.add(key);
    rows.push({co,title,url:link,evidence_url:evidence,salary_evidence_url:salaryEvidence,
      checked_at:p.checked_at,end:p.end||'',deadline_at:p.deadline_at||'',deadline_label:clean(p.deadline_label,80)||(p.end?'마감 '+p.end:'마감일 미기재'),
      verification:known?'confirmed':'salary_unknown',
      salary_label:known?wonLabel(p.salary_min_krw):'연봉 확인 필요',
      salary_min_krw:known?p.salary_min_krw:null, preferred_salary:known&&p.salary_min_krw>=policy.preferred_annual_krw,
      stacks:Array.isArray(p.stacks)?p.stacks.slice(0,20).map(x=>clean(x,40)).filter(Boolean):[], location:clean(p.location,80), employment:clean(p.employment,40),new:p.new===true});
  }
  rows.sort((a,b)=>Number(a.verification!=='confirmed')-Number(b.verification!=='confirmed')||
    Number((a.salary_min_krw||0)<policy.preferred_annual_krw)-Number((b.salary_min_krw||0)<policy.preferred_annual_krw)||
    (a.end||'9999').localeCompare(b.end||'9999'));
  return {at:data.generated_at,rows,policy:{min_annual_krw:policy.min_annual_krw,preferred_annual_krw:policy.preferred_annual_krw}};
}

// Older PC desk records can be shown as candidates, never falsely kept verified after expiration.
export function pcCandidates(items,now=Date.now()){
  return (Array.isArray(items)?items:[]).filter(x=>x&&sourceURL(x.url)&&(!x.end||(safeDate(x.end)&&x.end>=day(now)))&&(!x.deadline_at||(Number.isFinite(stamp(x.deadline_at))&&stamp(x.deadline_at)>now)))
    .slice(0,12).map(x=>{
      const current=fresh(stamp(x.checked_at),now);
      return {...x,url:sourceURL(x.url),
        verification:current&&['confirmed','salary_unknown'].includes(x.verification)?x.verification:'unverified'};
    });
}

export function filterCareer(rows, query='', filter='all', now=Date.now()){
  const terms=String(query).trim().toLowerCase().split(/\s+/).filter(Boolean),today=day(now);
  return rows.map(p=>fresh(stamp(p.checked_at),now)?p:{...p,verification:'unverified',preferred_salary:false,salary_evidence_url:''}).filter(p=>{
    if(p.end&&(!safeDate(p.end)||p.end<today))return false;
    if(p.deadline_at&&(!Number.isFinite(stamp(p.deadline_at))||stamp(p.deadline_at)<=now))return false;
    const words=[p.co,p.title,p.location,p.employment,...(p.stacks||[]),...(p.matched||[]),...(p.missing||[])].join(' ').toLowerCase();
    if(!terms.every(t=>words.includes(t)))return false;
    if(filter==='preferred')return p.verification==='confirmed'&&p.preferred_salary===true;
    if(filter==='soon'){
      const left=(Date.parse(p.end)-Date.parse(today))/86400000;
      return p.verification==='confirmed'&&left>=0&&left<=3;
    }
    return filter==='all'||p.verification===filter;
  });
}
