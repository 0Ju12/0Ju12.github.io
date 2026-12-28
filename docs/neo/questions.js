// 되묻기 on the phone: the question of a job that waits, at home and on the job's own page. ask.js draws it, as on the PC;
// here is what only the phone needs: an answer goes to the PC like every request, and until the PC names it, it is on its way.
import { pcStatus } from './core.js';
import { $ } from './dom.js';
import { drawAsks } from './ask.js';

const KEY = 'neo.phone.asks', mine = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const keep = list => localStorage.setItem(KEY, JSON.stringify(list.slice(-40)));
export const forgetAsks = () => localStorage.removeItem(KEY);
// Answers on their way and refused ones, for the questions that are still open.
export function askState(state, sent) {
  const answers = new Map((state?.requests || []).map(r => [r.id, r])), open = new Set((state?.asks?.open || []).map(a => a.job)), going = {}, errors = {};
  const on = pcStatus(state).on, left = sent.filter(s => open.has(s.job));
  for (const s of left) {
    const answer = answers.get(s.id);
    if (!answer) { going[s.job] = on ? true : 'PC를 켜면 전해져요.'; delete errors[s.job]; }
    else if (answer.error) { errors[s.job] = answer.error; delete going[s.job]; }
  }
  return { left, going, errors };
}
const seen = { state: null, send: null, job: null };
async function act(request) {
  await seen.send(request);
  keep([...mine(), { id: request.id, job: request.job }]); draw();
}
function draw() {
  const on = seen.state?.capabilities?.ask_first === true, view = on ? seen.state.asks : { open: [] }, { left, going, errors } = askState(seen.state, mine());
  if (seen.state && left.length !== mine().length) keep(left);
  drawAsks($('#ask-home'), view, { act, open: job => { location.hash = '#job/' + job; }, going, errors });
  drawAsks($('#ask-job'), view, { act, only: seen.job, going, errors });
}
/* job: the number of the job page that is open, else 0. */
export function drawQuestions(state, sendSmall, job) { Object.assign(seen, { state, send: sendSmall, job }); draw(); }
