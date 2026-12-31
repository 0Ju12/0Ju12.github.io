// The 소식 and 준비 screens and the saved skills, drawn from desk.json (phone_desk.py on the PC writes it).
import { scope, month, dayLine, dayText, pipeline, number, moveText, dday, when, RIM, NEAR, researchRows, researchURL, researchBriefing, researchDriveBackup, crossSourceView, researchRecommendation, watchView, videoTask, repoTask, repoJob, docFacts, evenMarks, deadlineRows } from './core.js';
import { $, node, item, fill, shape, rich } from './dom.js';
import { drawLab } from './lab.js';
import { drawInsight } from './insight.js';
import {pcCandidates, sourceURL, kstTime, filterCareer, today as koreaDay} from './career.js';

const EMPTY = 'PC에서 새 버전의 네오를 켜면 여기에 보여요.';
const out = { target: '_blank', rel: 'noopener noreferrer' };
const safe = url => /^https:\/\//.test(url || '') ? url : '';
const share = (el, name, value) => { el.style.setProperty(name, value); return el; };

// ---- 소식 ------------------------------------------------------------------------------------------------------
let field = '', picked = -1, span = 'today', tab = 'lab', swept = false;
const news = { desk: null, state: null, seen: false };
export const NEWS = ['lab','insight','radar','github','research'];
let researchSource='';

export function drawNews(desk, state, wanted, seen = true) {
  if (NEWS.includes(wanted)) tab = wanted;
  news.desk = desk; news.state = state; news.seen = seen;
  const has = tab === 'lab' ? desk : desk?.[tab];
  for (const name of NEWS) {
    const on = name === tab, button = $('#tab-' + name);
    button.setAttribute('aria-selected', on); button.tabIndex = on ? 0 : -1; $(name === 'lab' ? '#lab-panel' : '#' + name).hidden = !on || !has;
  }
  $('#news-empty').hidden = Boolean(has);
  $('#news-empty').textContent = !desk && !seen ? '불러오는 중…' : desk && tab === 'github' ? '아직 모은 GitHub 순위가 없어요. PC의 네오가 하루에 한 번 모아요.' : EMPTY;
  if (has) ({ lab: () => drawLab(desk, state), insight: () => drawInsight($('#insight'), has, { read: v => { location.hash = '#job/' + v.job; } }), radar: () => drawRadar(has), github: () => drawGithub(has), research: () => drawResearch(has) })[tab]();
}
const again = () => drawNews(news.desk, news.state, '', news.seen);
// The address remembers the part, so 뒤로 and a reload come back to it.
function pick(name) { tab = name; history.replaceState(null, '', '#lab/' + name); again(); scrollTo(0, 0); }
for (const name of NEWS) {
  $('#tab-' + name).onclick = () => pick(name);
  $('#tab-' + name).onkeydown = e => { if (/^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); pick(NEWS[(NEWS.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : NEWS.length - 1)) % NEWS.length]); $('#tab-' + tab).focus(); } };
}

function drawCrossSource(host,cross){
  if(!cross)return;
  host.append(node('strong','같은 기술을 다룬 GitHub과 유튜브'),node('p',cross.plan_allowed?'같은 저장소의 GitHub 고정 커밋 계획부터 검토':'공동 계획 보류 · 문서·라이선스 확인 필요',{class:'muted'}),
    node('small','연결 확인 '+when(cross.verified_at)+' · PC 기록, 성과 미검증',{class:'muted'}));
  const links=node('p',null,{class:'acts'});links.append(node('a','연결 저장소 ↗',{href:cross.repo,...out}),node('a','연결 커밋 ↗',{href:cross.commit,...out}));
  cross.videos.slice(0,8).forEach((url,i)=>links.append(node('a','관련 영상 '+(i+1)+' ↗',{href:url,...out})));
  if(cross.videos.length>8)links.append(node('small','전체 '+cross.videos.length+'개 · PC에서 확인'));
  host.append(links);
}
function drawDailyResearch(value){
  const d=researchBriefing(value),box=$('#research-daily');box.hidden=!d;box.replaceChildren();if(!d)return;
  const stamp=value=>{try{return new Intl.DateTimeFormat('ko-KR',{timeZone:d.zone||'UTC',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(value));}catch{return new Date(value).toISOString().slice(0,16).replace('T',' ')+' UTC';}};
  box.append(node('small','아침에 저장한 요약 · 실시간 아님',{class:'research-tag'}),node('h3',d.day+' 연구 브리핑'),
    node('p','정리 '+stamp(d.created_at)+(d.zone?' · '+d.zone:'')+' · '+(d.read_at?'PC에서 읽음':'PC에서 미확인')),
    node('p',d.limited?'일부 출처에서 최신 데이터 확인 제한 · 이전 저장본은 PC에서 확인':'저장 시점의 최근 성공 기록 기준',{class:'muted'}));
  if(d.total!==null)box.append(node('strong','초기·새/변경 후보 '+d.total+'개 · '+d.items.length+'개 표시'+(d.deferred?' · 다음 후보 '+d.deferred+'개':'')));
  for(const s of d.sources)box.append(node('small',s.name+' · '+(s.label||'상태 확인 필요')+' · 전체 성공 '+(s.last_success?stamp(s.last_success):'확인 전'),{class:'muted'}));
  for(const item of d.items){
    const details=node('details');details.append(node('summary',item.source+' · '+item.change_label+' · '+item.title),
      node('p',item.summary),node('small',item.evidence_level,{class:'research-tag'}));
    for(const [label,key] of [['선정 이유','why'],['확인 근거','evidence'],['가설','hypothesis'],['환경','environment'],['성공 판정','validation'],['예상 검토','effort'],['미확인','unknowns']]){
      let value=item[key];if(Array.isArray(value))value=value.join(' · ');
      if(value)details.append(node('strong',label),node('p',value));
    }
    if(item.recommendation)details.append(node('small','추천 규칙 · '+item.recommendation.label+(item.recommendation.priority_count?' · 우선 주제 '+item.recommendation.priority_count+'개 일치':''),{class:'research-tag'}));
    drawCrossSource(details,item.cross_source);
    const links=node('p',null,{class:'acts'});
    for(const [label,key] of [['원본','url'],['README','readme_url'],['커밋','commit_url']])if(item[key])links.append(node('a',label+' ↗',{href:item[key],...out}));
    details.append(links);box.append(details);
  }
  if(!d.items.length)box.append(node('p','표시할 새 근거가 없습니다. 검토 및 설정은 PC에서 진행하세요.',{class:'muted'}));
}
function drawResearch(data){
  drawDailyResearch(data.briefing);
  const items=researchRows(data), list=researchRows(data,researchSource);
  const stats=data.stats, fresh=stats&&Number.isInteger(stats.new_24h)?stats.new_24h:null, total=Number.isInteger(data.count)?data.count:items.length;
  $('#research-state').textContent=!data.updated?'아직 첫 자동 정리를 기다리고 있어요.':`후보 ${total}개가 모였어요.`+(fresh?` 최근 하루 사이에 ${fresh}개가 새로 왔어요.`:'')+(total>items.length?` 여기에는 ${items.length}개를 보여요.`:'')+` ${when(data.updated)}에 정리했어요.`;
  const backup=researchDriveBackup(data.drive_backup);
  if(backup){
    const box=$('#research-drive-state');box.hidden=false;box.replaceChildren(node('strong','Drive 연구 백업 · PC 저장 상태'),node('p',!backup.enabled?'새 연구 파일 자동 백업 꺼짐':!backup.configured?'Drive 인증 설정 필요':'검증 '+backup.counts.verified+'개 · 미완료 '+(backup.counts.pending+backup.counts.uploading+backup.counts.retry)+'개'),
      node('small','마지막 원격 확인 '+(backup.last_verified?when(backup.last_verified):'확인 전')+(backup.legacy_count!==null?' · 기존 원문 영수증 '+backup.legacy_count+'개':'')+(backup.error_label?' · '+backup.error_label:''),{class:'muted'}));
  }else{$('#research-drive-state').hidden=true;$('#research-drive-state').replaceChildren();}
  chips('#research-source',[['','전체'],['GitHub','GitHub'],['YouTube','YouTube']],researchSource,key=>{researchSource=key;again()});
  fill('#research-items',list.map(c=>{
    const li=node('li'), card=node('article',null,{class:'research-card'}), r=c.review, l=r?.lab;
    const words=v=>(Array.isArray(v)?v:[v]).filter(t=>typeof t==='string'&&t).join(', ');
    card.append(node('small',[c.source,r&&typeof r.label==='string'?r.label:'',r?.active===false?'지금 목록에서 빠짐':'',r?.changed?'다시 볼 것':'',l&&typeof l.phase==='string'?l.phase+' '+({queued:'대기',running:'진행 중',done:'완료',failed:'실패',cancelled:'취소'}[l.state]||'확인 필요'):''].filter(Boolean).join(', '),{class:'research-tag'}),
      node('h3'),node('p',c.summary||''));
    card.querySelector('h3').append(node('a',c.title,{href:researchURL(c.url),...out}));
    if(words(c.hypothesis))card.append(node('strong','시험해 볼 것'),node('p',words(c.hypothesis)));
    const cross=c.review?.active===false?null:crossSourceView(c);drawCrossSource(card,cross);
    const details=node('details'); details.append(node('summary',cross?.plan_allowed&&c.source==='YouTube'?'개별 영상 계획 (GitHub 계획 먼저 검토)':'고른 이유와 계획'));
    for(const [label,key] of [['고른 이유','why'],['확인한 근거','evidence'],['환경','environment'],['성공 기준','validation'],['주의','risks']])
      if(words(c[key]))details.append(node('strong',label),node('p',words(c[key])));
    const rec=researchRecommendation(c.recommendation);if(rec)details.append(node('strong','추천 규칙'),node('p',rec.label+(rec.priority_count?`, 우선 주제 ${rec.priority_count}개 일치`:'')));
    const facts=docFacts(c.analysis);if(facts)details.append(node('strong','README에서 확인한 것'),node('p',facts));
    card.append(details); const links=node('p',null,{class:'acts'});
    for(const [label,key] of [['README','readme_url'],['커밋','commit_url']]){
      const url=researchURL(c[key]); if(url)links.append(node('a',label,{href:url,...out}));
    }
    if(links.childElementCount)details.append(links);li.append(card);return li;
  }),'아직 해당 출처의 후보가 없어요.');
}
function chips(target, list, on, choose) {
  $(target).replaceChildren(...list.map(([key, label]) => {
    const b = node('button', label, { type: 'button', 'aria-pressed': key === on });
    b.onclick = () => choose(key);
    return b;
  }));
}
// Writes the request into 새 요청. It leaves this phone only when 보내기 is pressed there.
function askFor(task, name) {
  const b = node('button', '분석 맡기기', { type: 'button', 'aria-label': name + ' 분석 맡기기' });
  b.onclick = () => document.dispatchEvent(new CustomEvent('neo:ask', { detail: { task, web: true } }));
  return b;
}
const videoLine = v => [v.channel, dayText(v.day)].filter(Boolean).join(', ');
function pips(score) {
  const el = node('span', null, { class: 'pips', role: 'img', 'aria-label': `관련도 5점 중 ${score}점` });
  for (let i = 1; i <= 5; i++) el.append(node('i', null, i <= score ? { class: 'on' } : {}));
  return el;
}

function drawRadar(radar) {
  const today = news.state?.home?.today || koreaDay(), map = scope(radar.items, today), svg = $('#scope');
  const C = [180, 150], R = 116, at = (angle, far) => [C[0] + Math.cos(angle * Math.PI / 180) * R * far, C[1] + Math.sin(angle * Math.PI / 180) * R * far].map(v => +v.toFixed(1));
  if (!map.fields.some(f => f.name === field)) field = '';
  const parts = [];
  if (field) {                                                         // the chosen direction is lit
    const f = map.fields.find(x => x.name === field), a = at(f.angle - map.wide / 2, 1), b = at(f.angle + map.wide / 2, 1);
    parts.push(map.fields.length > 1 ? shape('path', { class: 'beam', d: `M${C}L${a}A${R} ${R} 0 ${map.wide > 180 ? 1 : 0} 1 ${b}Z` }) : shape('circle', { class: 'beam', cx: C[0], cy: C[1], r: R }));
  }
  for (const [age, label] of [[0, ''], [7, '1주'], [RIM, '2주']]) {
    const r = R * (NEAR + (1 - NEAR) * age / RIM), corner = map.fields.length > 1 ? map.wide / 2 - 90 : -90, [tx, ty] = at(corner, r / R);
    parts.push(shape('circle', { class: 'ring', cx: C[0], cy: C[1], r: r.toFixed(1) }));
    if (label) parts.push(shape('text', { class: 'age', x: tx - 4, y: ty + 11, 'text-anchor': 'end' }, label));
  }
  parts.push(shape('text', { class: 'age now', x: C[0], y: C[1] + 4 }, '오늘'));
  map.fields.forEach((f, i) => {
    if (map.fields.length > 1) { const [x, y] = at(f.angle + map.wide / 2, 1), [u, v] = at(f.angle + map.wide / 2, NEAR); parts.push(shape('line', { class: 'ring', x1: u, y1: v, x2: x, y2: y })); }
    const [x, y] = at(f.angle, 1.11), side = Math.cos(f.angle * Math.PI / 180), words = f.name.length > 6 ? f.name.replace('·', '· ').split(/\s+/) : [f.name];
    const lines = words.length > 2 ? [words[0], words.slice(1).join(' ')] : words, up = Math.sin(f.angle * Math.PI / 180) < -0.5 ? (lines.length - 1) * 14 : 0;
    const label = shape('text', { class: 'field' + (f.name === field ? ' on' : ''), 'text-anchor': side > 0.3 ? 'start' : side < -0.3 ? 'end' : 'middle' });
    lines.forEach((l, n) => label.append(shape('tspan', { x, y: (y + 4 - up + n * 14 - (Math.abs(side) > 0.3 && !up ? (lines.length - 1) * 7 : 0)).toFixed(1) }, l)));
    parts.push(label);
  });
  for (const m of [...map.marks].sort((a, b) => (a.n === picked) - (b.n === picked))) {   // the chosen mark lies on top
    const v = radar.items[m.n], [x, y] = at(m.angle, m.far), g = shape('g', { class: ['mark', v.fresh ? 'fresh' : '', field && map.fields[m.sector].name !== field ? 'dim' : '', m.n === picked ? 'on' : ''].join(' ').trim(), tabindex: 0, role: 'button', 'aria-label': v.title });
    share(g, '--wait', ((m.angle + 450) % 360 / 360 * 1.5).toFixed(2) + 's');
    g.append(shape('circle', { class: 'touch', cx: x, cy: y, r: 13 }), shape('circle', { class: 'dot', cx: x, cy: y, r: m.size.toFixed(1) }));
    g.onclick = () => { picked = m.n; again(); };
    g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); picked = m.n; again(); $('#scope .mark.on')?.focus(); } };
    parts.push(g);
  }
  if (!swept) { swept = true; svg.classList.add('sweep'); parts.push(shape('path', { class: 'arm', d: `M${C}L${C[0]} ${C[1] - R}A${R} ${R} 0 0 1 ${at(-50, 1)}Z` })); setTimeout(() => { svg.classList.remove('sweep'); svg.querySelector('.arm')?.remove(); }, 2300); }
  svg.replaceChildren(...parts);

  const w = watchView({ radar, lab: news.desk?.lab }, news.state), v = w.items.find(x => x.n === picked) || w.items.find(x => x.url && x.url === radar.items[picked]?.url), pick = $('#scope-pick');
  pick.replaceChildren(...(v ? [video(v, 'b')] : [node('p', radar.items.length ? '점을 누르면 어떤 영상인지 보여요. 안쪽일수록 새 영상이에요.' : '아직 찾은 영상이 없어요.')]));
  $('#watch-title').textContent = w.title; $('#watch-text').textContent = w.text;
  $('#radar-line').textContent = radar.checked ? `마지막 확인은 ${when(radar.checked)}이에요.` : '';
  chips('#fields', [['', '전체'], ...map.fields.map(f => [f.name, `${f.name} ${f.n}`])], field, key => { field = key; picked = -1; again(); });
  const list = w.items.filter(x => !field || map.fields[map.marks[x.n].sector].name === field), rows = xs => xs.map(x => { const li = node('li'); li.append(video(x, 'span')); return li; });
  const done = list.filter(x => !x.fresh).sort((a, b) => (b.score || 0) - (a.score || 0) || b.day.localeCompare(a.day));
  $('#watch-done').hidden = !done.length; fill('#videos-done', rows(done), '');
  fill('#videos', rows(list.filter(x => x.fresh).sort((a, b) => b.day.localeCompare(a.day))), field ? '이 분야에는 기다리는 새 영상이 없어요.' : '기다리는 새 영상이 없어요.');
}
function video(v, tag) {
  const box = node('div', null, { class: 'video' }), head = node(tag, v.title, { class: 'title' });
  box.append(head, node('small', videoLine(v)));
  if (v.score) box.append(pips(v.score));
  if (v.summary) box.append(rich(node('p'), evenMarks(v.summary)));
  const acts = node('p', null, { class: 'acts' });
  if (v.job) acts.append(node('a', '분석 읽기', { href: '#job/' + v.job }));
  if (safe(v.url)) acts.append(node('a', '영상 보기', { href: v.url, ...out }));
  if (v.asked) box.append(node('p', v.asked, { class: 'muted' }));
  else if (v.fresh && videoTask(v)) acts.append(askFor(videoTask(v), v.title));
  box.append(acts);
  return box;
}

const SPANS = [['today', '오늘'], ['week', '이번 주'], ['new', '새로 나온 것']];
function bar(label, value, part, tail, extra = 0) {
  const row = node('div', null, { class: 'bar' }), track = node('i', null, { 'aria-hidden': 'true' });
  if (extra) track.append(share(node('b', null, { class: 'soft' }), '--w', (extra * 100).toFixed(1) + '%'));
  track.append(share(node('b'), '--w', (part * 100).toFixed(1) + '%'));
  row.append(node('span', label), node('strong', value), track);
  if (tail) row.append(node('small', tail));
  return row;
}
function drawGithub(gh) {
  $('#github-brief').hidden = !gh.lines.length; $('#github-none').hidden = gh.lines.length > 0; $('#github-brief').replaceChildren(...gh.lines.map(l => node('li', l)));
  chips('#spans', SPANS, span, key => { span = key; again(); });
  const rows = gh[span] || [], top = Math.max(1, ...rows.map(r => r.gain || 0));
  $('#repos').replaceChildren(...rows.map((r, i) => {
    const li = node('li'), a = node('a', null, { href: 'https://github.com/' + r.name.split('/').map(encodeURIComponent).join('/'), ...out }), [owner, repo] = r.name.split('/');
    const name = node('span', null, { class: 'repo' }); name.append(node('span', owner + '/'), node('b', repo));
    if (gh.mine.includes(r.name)) name.append(node('em', '관심사'));
    a.append(node('span', i + 1, { class: 'rank' }), name, node('strong', (span === 'new' ? '★ ' : '+') + number(r.gain)), share(node('i', null, { 'aria-hidden': 'true' }), '--w', (100 * (r.gain || 0) / top).toFixed(1) + '%'));
    if (r.text) a.append(node('p', r.text));
    const job = repoJob(news.state, r.name), acts = node('p', null, { class: 'acts' });
    acts.append(job?.done ? node('a', '분석 읽기', { href: '#job/' + job.id }) : job ? node('span', job.text, { class: 'muted' }) : askFor(repoTask(r.name), r.name));
    a.append(node('small', [r.language, span !== 'new' && `전체 별 ${number(r.stars)}`, r.age != null && `${r.age}일 전 공개`, span === 'today' && moveText(r.move), r.check && '별이 갑자기 늘어 확인이 필요해요'].filter(Boolean).join(', ')));
    li.append(a, acts); return li;
  }));
  const most = Math.max(1, ...gh.languages.map(l => l[1]));
  $('#languages').replaceChildren(...gh.languages.map(([name, n]) => bar(name, '+' + number(n), n / most)));
  $('#github-day').textContent = `${gh.day}에 모은 숫자예요.`;
}

// ---- 준비 ------------------------------------------------------------------------------------------------------
let back = 0, chosen = '', tapped = false;
const prep = { desk: null, state: null, career: null };
export function drawPrep(desk, state, career=null) {
  prep.desk = desk; prep.state = state; prep.career = career;
  const home = state?.home || {}, p = desk?.prep || {}, today = home.today || koreaDay();
  const shown = month(today, back, p.calendar, state?.applications || []);
  $('#month-title').textContent = shown.title; $('#month-back').disabled = back >= 2; $('#month-next').disabled = back <= -1;
  if (!tapped || !shown.cells.some(c => c.key === chosen)) chosen = shown.cells.find(c => c.today)?.key || '';
  const cells = shown.cells.map((c, i) => {
    const b = node('button', c.day, { type: 'button', 'data-heat': c.heat, 'aria-label': dayLine(c), 'aria-pressed': c.key === chosen });
    if (!i) share(b, '--col', shown.lead + 1);
    if (c.today) b.classList.add('today');
    if (c.due.length) b.classList.add('due'); else if (c.posts) b.classList.add('posting');
    b.onclick = () => { chosen = c.key; tapped = true; drawPrep(prep.desk, prep.state, prep.career); $('#month [aria-pressed=true]')?.focus(); };
    return b;
  });
  $('#month').replaceChildren(...['월', '화', '수', '목', '금', '토', '일'].map(d => node('span', d, { 'aria-hidden': 'true' })), ...cells);
  const day = shown.cells.find(c => c.key === chosen);
  $('#month-day').textContent = day ? dayLine(day) : '날짜를 누르면 그날의 마감과 기록이 보여요.';

  const apps = state?.applications || [], ahead = new Set(deadlineRows(state, {}, today).list.map(a => a.id)), lanes = pipeline(apps.filter(a => !ahead.has(a.id)));
  $('#deadlines').hidden = !ahead.size;                                       // alerts.js draws these: they have a deadline ahead
  $('#apply').replaceChildren(...(lanes.length ? [lane(lanes, today)] : ahead.size ? [] : [node('p', '적어 둔 지원 현황이 없어요.', { class: 'muted' })]));
  refilterCareer();
  $('#prep-note').hidden = Boolean(desk); $('#prep-note').textContent = '연습, 익힘은 ' + EMPTY; $('#prep-desk').hidden = !desk;
  if (!desk) return;
  fill('#picks', (p.picks || []).map(x => item(x.q, [x.why, x.c].filter(Boolean).join(', '))), '오늘 복습할 질문이 없어요.');
  $('#weak').replaceChildren(...((p.weakness || []).length ? p.weakness.map(w => bar(w.c, `${w.solid}/${w.total}`, w.solid / w.total, w.due ? `복습할 질문 ${w.due}개` : '', w.tried / w.total)) : [node('p', '아직 연습한 질문이 없어요.', { class: 'muted' })]));
  fill('#goals', (p.goals || home.goals || []).map(g => node('li', g)), '적어 둔 목표가 없어요.');
}
$('#month-back').onclick = () => { back++; tapped = false; drawPrep(prep.desk, prep.state, prep.career); };
$('#month-next').onclick = () => { back--; tapped = false; drawPrep(prep.desk, prep.state, prep.career); };
// The prep list has its own controls and disclosure state. Leave the brief home rows alone.
function refilterCareer() {
  const list = $('#posts'), query = $('#posts-query'), filter = $('#posts-filter');
  const current = prep.career, now = Date.now();
  const filtering = Boolean(query.value.trim()) || filter.value !== 'all';
  const rows = current ? filterCareer(current.rows, '', 'all', now).filter(x => sourceURL(x.url))
    : pcCandidates(prep.desk?.prep?.posts, now);
  const selected = filtering ? filterCareer(rows, query.value, filter.value, now) : rows;
  const count = filtering ? `검색 결과 ${selected.length}개 / 전체 ${rows.length}개` : `공고 ${rows.length}개`;
  const unknown = rows.filter(x => x.verification === 'salary_unknown').length;
  const source = current ? kstTime(current.at) + ' 브리핑' : rows.length ? 'PC 마지막 기록' : '새 브리핑을 아직 읽지 못했어요.';
  const summary = !filtering && unknown ? count + ' · 연봉 확인 필요 ' + unknown + '개' : count;
  $('#posts-status').replaceChildren(node('b', summary), node('span', (navigator.onLine ? '' : '오프라인 · ') + source));
  $('#posts-reset').hidden = !filtering;

  const active = document.activeElement, focused = list.contains(active) && active.closest('li');
  const key = li => li.querySelector('.post')?.href;
  const expanded = new Set([...list.querySelectorAll('details[open]')].map(el => key(el.closest('li'))));
  const today = koreaDay(now);
  const items = selected.map(x => prepPost(x, today, expanded.has(x.url)));
  const empty = rows.length ? '조건에 맞는 공고가 없어요. 검색어나 필터를 바꿔 보세요.'
    : current ? '오늘 확인된 공고가 없어요.' : '다음 브리핑 때 다시 확인해요.';
  fill('#posts', items, empty);
  if (focused && !active.isConnected) {
    const row = [...list.children].find(li => key(li) === key(focused));
    const target = row && [...row.querySelectorAll('summary,a')].find(el => el.className === active.className);
    (target || row?.querySelector('summary') || query).focus();
  }
}
$('#posts-query').addEventListener('input', refilterCareer);
$('#posts-filter').addEventListener('change', refilterCareer);
$('#posts-reset').onclick = () => {
  $('#posts-query').value = ''; $('#posts-filter').value = 'all';
  refilterCareer(); $('#posts-query').focus();
};
for (const event of ['online', 'offline']) addEventListener(event, () => {
  if (!$('#view-prep').hidden) refilterCareer();
});

function prepPost(x, today, expanded) {
  const li = node('li'), checked = x.verification === 'confirmed', open = x.verification === 'salary_unknown';
  const company = node('div', x.co, { class: 'company' });
  if (x.new && (checked || open)) company.append(node('span', '새 공고'));
  if (checked) company.append(node('b', '연봉 확인'));
  const pay = checked ? (x.salary_label || '연봉 조건 확인') + (x.preferred_salary ? ' · 희망 연봉 충족' : '')
    : open ? '접수 확인 · 연봉 확인 필요' : '접수·연봉 재확인 필요';
  const exact = kstTime(x.deadline_at);
  const date = exact || x.deadline_label || x.end || '마감일 미기재';
  const end = exact ? koreaDay(Date.parse(x.deadline_at)) : x.end;
  const due = node('div', null, { class: 'deadline' });
  if (end) {
    const left = dday(end, today);
    due.append(node('b', left, { class: /^D-(day|[1-3])$/.test(left) ? 'soon' : '' }));
  }
  due.append(/^마감/.test(date) ? date : '마감 ' + date);
  li.append(company, node('h3', x.title), node('small', [x.location || '지역 미기재', x.employment || '고용 형태 미기재'].join(' · ')),
    node('div', pay, { class: checked ? 'pay verified' : 'pay' }), due);

  const name = x.co + ' ' + x.title;
  const link = node('a', '공고 열기', { class: 'post', href: x.url, 'aria-label': '공고 열기 (새 탭) · ' + name, ...out });
  link.append(node('span', '↗', { 'aria-hidden': 'true' }));
  const details = node('details'), body = node('div', null, { class: 'post-info' });
  details.open = expanded;
  details.append(node('summary', '상세와 근거', { 'aria-label': '상세와 근거 · ' + name }), body);
  const time = kstTime(x.checked_at);
  body.append(node('div', time ? '마지막 확인 ' + time : '확인 시각 미기재'));
  if (!checked && !open) body.append(node('div', '최신 접수 여부와 연봉은 공고에서 확인하세요.'));
  if (x.stacks?.length) body.append(node('div', '기술 · ' + x.stacks.join(', ')));
  if (Number.isFinite(x.score)) body.append(node('div', '기술 매칭 ' + x.score + '점 (합격 확률은 아니에요)'));
  if (x.missing?.length) body.append(node('div', '더 확인할 기술: ' + x.missing.join(', ')));
  const refs = node('div', null, { class: 'career-refs' });
  for (const [value, label, kind] of [[x.evidence_url, '접수 근거', 'receipt'], [checked && x.salary_evidence_url, '연봉 근거', 'salary']]) {
    const href = sourceURL(value);
    if (href) refs.append(node('a', label + ' ↗', { href, class: kind, 'aria-label': label + ' (새 탭) · ' + name, ...out }));
  }
  if (refs.childElementCount) body.append(refs);
  li.append(link, details);
  return li;
}

function lane(lanes, today) {
  const ol = node('ol', null, { class: 'lane' });
  for (const { stage, list } of lanes) {
    const li = node('li'), ul = node('ul');
    ul.append(...list.map(a => {
      const left = a.due ? dday(a.due, today) : '', row = node('li');
      row.append(node('b', a.name), node('span', a.role || ''), ...(left ? [node('em', left, /^D-(day|[0-3])$/.test(left) ? { class: 'soon' } : {})] : []));
      return row;
    }));
    li.append(node('h3', `${stage} ${list.length}`), ul); ol.append(li);
  }
  return ol;
}
export function drawCareer(list, status, current, oldPosts, today, limit=60) {
  const rows=current?current.rows:pcCandidates(oldPosts);
  const good=rows.filter(r=>r.verification==='confirmed').length, unknown=rows.length-good;
  const desc=current
    ? '확인된 공고 '+good+'개'+(unknown?', 연봉 확인 필요 '+unknown+'개':'')+'. '+kstTime(current.at)+' 브리핑'
    : rows.length?'PC 마지막 기록, 확인된 공고 '+good+'개'+(unknown?', 확인 필요 '+unknown+'개':''):'새 브리핑을 아직 읽지 못했어요.';
  const isPrep=list==='#posts', selected=isPrep?filterCareer(rows,$('#posts-query').value,$('#posts-filter').value):filterCareer(rows);
  $(status).textContent=desc+(isPrep&&selected.length!==rows.length?'. '+selected.length+'개만 보는 중':'');
  fill(list,selected.slice(0,limit).map(x=>post(x,today,!isPrep)),rows.length?'검색·필터에 맞는 공고가 없어요.':current?'오늘 확인된 공고가 없어요.':'다음 브리핑 때 다시 확인해요.');
}
function post(x, today, brief=false) {      // brief: the home screen, where the briefing's own time stands above
  const li=node('li'), link=sourceURL(x.url), box=node(link?'a':'div',null,{class:'post',...(link?{href:link,...out}:{})});
  const checked=x.verification==='confirmed', open=x.verification==='salary_unknown';
  const flag=node('span',checked?'확인':open?'급여':'후보',{class:'career-flag'+(checked?' verified':'')});
  const text=node('span',null,{class:'career-text'});
  text.append(node('b',x.title),node('small',[x.co,x.location,x.employment].filter(Boolean).join(', ')));
  text.append(node('small',checked?((x.salary_label||'연봉 조건 확인')+(x.preferred_salary?', 희망 연봉 충족':'')):open?'접수 확인, 연봉은 확인 필요':'접수와 연봉 모두 다시 확인 필요',{class:checked?'career-pay verified':'career-pay'}));
  text.append(node('small',[x.end?dday(x.end,today):'',(x.deadline_label||(x.end?dayText(x.end):'마감 미기재')).replace(/^마감 /,''),x.new?'새 공고':'',x.checked_at&&!brief?kstTime(x.checked_at)+'에 확인':''].filter(Boolean).join(', ')));
  if(Number.isFinite(x.score))text.append(node('small','기술 매칭 '+x.score+'점 (합격 확률은 아니에요)'));
  if(x.missing?.length)text.append(node('small','더 확인할 기술: '+x.missing.join(', ')));
  box.append(flag,text);li.append(box);
  if(brief)return li;
  const refs=node('div',null,{class:'career-refs'});
  for(const [value,label] of [[x.evidence_url,'접수 근거'],[checked?x.salary_evidence_url:'','연봉 근거']]){
    const href=sourceURL(value);if(href)refs.append(node('a',label,{href,...out}));
  }
  if(refs.childElementCount)li.append(refs);
  return li;
}

// ---- saved skills ----------------------------------------------------------------------------------------------
export function drawSkills(desk, use) {
  const list = desk?.skills || [], routines = list.filter(s => s.routine);
  const box = $('#skill-box'), skills = $('#skills');
  box.hidden = !list.length; $('#routine-box').hidden = !routines.length;
  if (!list.length) box.open = false;
  $('#skill-count').textContent = list.length + '개';
  // Keep keyboard focus on refresh, even when a skill changes without a count change.
  list.forEach((s, i) => {
    let b = skills.children[i];
    if (!b) {
      b = node('button', null, { type: 'button' });
      b.append(node('b'), node('span')); skills.append(b);
    }
    b.firstChild.textContent = s.name; b.lastChild.textContent = s.task;
    b.onclick = () => { box.open = false; use(s); };
  });
  while (skills.childElementCount > list.length) skills.lastElementChild.remove();
  fill('#routines', routines.map(s => item(s.name, s.routine.enabled ? s.routine.label + (s.routine.next_run ? `, 다음 실행 ${when(s.routine.next_run)}` : '') : '꺼 둔 루틴이에요')), '');
}
