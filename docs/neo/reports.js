// Reports on finished experiments (lab_reports.py on the PC writes them). What was seen and what the AI said stay apart.
import { labReports, REPORT_WORDS, dayText } from './core.js';
import { $, node, fill } from './dom.js';

const out = { target: '_blank', rel: 'noopener noreferrer' };
const meta = r => [dayText(r.day), REPORT_WORDS[r.result], r.verdict && '판정 ' + r.verdict].filter(Boolean).join(', ');
export function drawReportList(desk) {
  const all = labReports(desk);
  const known = Array.isArray(desk?.lab?.reports);                              // a PC older than the reports sends no list
  $('#lab-reports').hidden = !all.length && (known || !desk);
  $('#lab-reports-note').textContent = known ? '끝까지 해 본 실험에서 알게 된 것이에요.' : '끝난 실험의 보고서는 PC의 네오를 새 버전으로 바꾸면 여기에 보여요.';
  fill('#lab-reports-list', all.map(r => {
    const li = node('li'), a = node('a', null, { href: '#report/' + r.id });
    a.append(node('span', r.title), node('small', meta(r) + (r.learned ? '' : ', 네오가 참고하지 않음'))); li.append(a);
    return li;
  }), '');
}
function part(title, texts, quiet) {
  if (!texts.length) return null;
  const box = node('section', null, quiet ? { class: 'said' } : {}), list = node('ul');
  list.append(...texts.map(t => { const li = node('li', t.text ?? t); if (t.basis) li.append(node('small', t.basis)); return li; }));
  box.append(node('h3', title), list);
  return box;
}
export function drawReport(desk, id, seen) {
  const r = labReports(desk).find(x => x.id === id), body = $('#report-body');
  $('#report-title').textContent = r?.title || '실험 보고서'; $('#report-meta').textContent = r ? meta(r) : '';
  if (!r) { body.replaceChildren(node('p', seen ? '이 보고서를 찾지 못했어요. 실험실에서 다시 골라 주세요.' : '불러오는 중…', { class: 'muted' })); return; }
  const values = node('dl', null, { class: 'measured' }), links = node('p', null, { class: 'acts' });
  for (const [name, value] of r.measures) { const row = node('div'); row.append(node('dt', name), node('dd', value)); values.append(row); }
  if (r.url) links.append(node('a', '원본', { href: r.url, ...out }));
  if (r.pr) links.append(node('a', '결과 코드 보기', { href: r.pr, ...out }));
  body.replaceChildren(...[
    node('p', r.conclusion, { class: 'lead' }), r.measures.length ? values : null,
    node('p', r.learned ? '네오가 답하거나 다음 실험을 제안할 때 이 보고서를 참고해요.' : r.why_not || '참고하지 않도록 PC에서 꺼 둔 보고서예요.', { class: 'learns', 'data-on': r.learned ? 1 : 0 }),
    part('무엇을 해 봤나', [r.about, r.question && '알아보려 한 것: ' + r.question].filter(Boolean)), part('해 보고 안 것', r.facts), part('AI가 적은 설명, 확인 전', r.told, true),
    part('한계와 다음에 해 볼 것', r.limits), part('쓸 곳', [r.apply].filter(Boolean)), r.guess ? node('p', r.guess, { class: 'muted' }) : null, links.childNodes.length ? links : null].filter(Boolean));
}
