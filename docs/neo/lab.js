// The lab at a glance, from the PC's own records. Nothing here starts, approves or stops an experiment.
import { labView, outcomeLine, when, number } from './core.js';
import { $, node, fill } from './dom.js';
import { drawReportList } from './reports.js';

const out = { target: '_blank', rel: 'noopener noreferrer' };
const MARK = { pass: '통과', fail: '실패', skip: '확인 안 됨', wait: '대기', live: '진행 중' };
function run(r) {
  const line = outcomeLine(r), li = node('li', null, { 'data-tone': line.tone }), box = node('div'), links = node('p', null, { class: 'acts' });
  const stamp = r.finished ? when(r.finished) : r.created ? when(r.created) + '에 맡김' : '';
  box.append(node('b', r.title), node('span', line.text), node('small', [line.word, stamp].filter(Boolean).join(', ')));
  links.append(node('a', '원본', { href: r.url, ...out }));
  if (r.pr) links.append(node('a', '결과 코드 보기', { href: r.pr, ...out }));
  box.append(links);
  li.append(node('i', null, { class: 'mark', role: 'img', 'aria-label': MARK[line.tone] }), box);
  return li;
}
function fact(name, value, detail) {
  const row = node('div'), dd = node('dd', value);
  if (detail) dd.append(node('small', detail));
  row.append(node('dt', name), dd);
  return row;
}
export function drawLab(desk, state) {
  const v = labView(desk, state);
  $('#lab-head').dataset.tone = v.tone;
  $('#lab-title').textContent = v.title; $('#lab-sub').textContent = v.sub;
  $('#lab-line').replaceChildren(...v.line.map(s => {
    const li = node('li', null, { 'data-state': s.state });
    li.append(node('b', s.n === null ? '—' : number(s.n)), node('span', s.label), node('small', s.note));
    return li;
  }));
  const last = v.last && outcomeLine(v.last);
  $('#lab-facts').replaceChildren(
    fact('자동 실험', v.auto === null ? '알 수 없음' : v.auto ? '켜짐' : '꺼짐', v.auto === null ? 'PC의 네오를 새 버전으로 바꾸면 보여요.' : ''),
    fact('마지막 실험', last ? `${when(v.last.finished || v.last.created)}, ${last.word}` : '아직 없음', last ? last.text : ''),
    fact('다음 실험', v.next));
  $('#lab-needs').hidden = !v.needs.length;
  fill('#lab-needs-list', v.needs.map(n => { const li = node('li'); li.append(node('b', n.title), node('span', n.text)); return li; }), '');
  $('#lab-now').hidden = !v.going.length;
  fill('#lab-now-list', v.going.map(run), '');
  drawReportList(desk);
  fill('#lab-past-list', v.past.map(run), '아직 끝난 실험이 없어요. PC에서 후보를 승인하면 결과가 여기에 쌓여요.');
  $('#lab-past-note').hidden = !v.past.some(r => r.phase_label !== '계획' && r.state === 'done');
  fill('#lab-collect', v.collect.map(c => {
    const li = node('li', null, { 'data-tone': c.paused ? 'skip' : c.ok ? 'pass' : 'part' }), box = node('div');
    box.append(node('b', c.name), node('span', c.paused ? '잠시 멈춰 두었어요.' : c.ok ? '빠짐없이 모았어요.' : '일부만 모았어요. 다음 차례에 이어서 모아요.'),
      node('small', [c.last && `마지막 ${when(c.last)}`, c.next && `다음 ${when(c.next)}`].filter(Boolean).join(', ')));
    li.append(node('i', null, { class: 'mark', role: 'img', 'aria-label': c.ok ? '정상' : '일부' }), box);
    return li;
  }), '아직 수집 기록이 없어요.');
}
export const labShort = (desk, state) => { const v = labView(desk, state); return { text: v.short, passed: v.line[3].n, made: v.line[2].n }; };
