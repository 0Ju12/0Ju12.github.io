// What 해원, the owner's ChatGPT agent, left for NEO. Nothing starts until 실행 is pressed here or on the PC.
import { handedView } from './core.js';
import { $, node } from './dom.js';

let drawn = '';
export function drawHaewon(items, state, waiting, sent, run) {
  const rows = handedView(items, state, waiting, sent), mark = JSON.stringify(rows);
  $('#haewon').hidden = !rows.length;
  if (mark === drawn) return;                                 // an open entry stays open when a look found nothing new
  drawn = mark;
  $('#haewon-list').replaceChildren(...rows.map(x => {
    const li = node('li'), more = node('details'), text = node('p', x.text, { class: 'handed-text' });
    more.append(node('summary', x.title), text);
    li.append(more);
    if (x.sent) { li.append(node('small', '네오에게 맡겼어요. PC가 켜져 있을 때 시작해요.')); return li; }
    const go = node('button', '실행', { type: 'button', 'aria-label': '실행: ' + x.title }), note = node('small', x.web ? '웹 검색도 써요' : '', { role: 'status' });
    go.onclick = async () => {
      go.disabled = true; note.textContent = '보내는 중…';
      const wrong = await run(x);
      if (wrong) { go.disabled = false; note.textContent = wrong; }
    };
    more.append(note, go);                                    // 실행 stands under the text, so it is read first
    return li;
  }));
}
