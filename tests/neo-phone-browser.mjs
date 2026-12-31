// Opens and presses every phone screen with made-up records. Usage: PLAYWRIGHT=<folder with playwright-core> [CHROMIUM_PATH=…] node tests/neo-phone-browser.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './neo-phone-server.mjs';

const { chromium } = createRequire((process.env.PLAYWRIGHT || process.cwd()) + '/x.js')('playwright-core');
const site = await serve(fileURLToPath(new URL('../docs', import.meta.url)));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--no-zygote'], env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' } });   // Korean file names
async function open(name, { width = 390, height = 844, hash = '', key = true } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const page = await context.newPage(); page.wrong = []; page.setDefaultTimeout(5000);
  page.on('pageerror', e => page.wrong.push(e.message));
  await page.goto(`${site.url}/${name}/neo/index.html${hash}`);
  if (key) { await page.fill('#key', 'github_pat_' + 'x'.repeat(40)); await page.tap('#key-form button'); }
  page.go = async to => { await page.evaluate(h => { location.hash = h; }, to); await page.waitForTimeout(150); };
  page.text = id => page.locator(id).innerText();
  page.end = async () => { assert.deepEqual(page.wrong, []); await context.close(); };
  return page;
}
// Runs in the page, using only synthetic records. Never follow a posting or evidence link.
async function checkPrepPosts({ state, desk, career }) {
  const { drawPrep } = await import('./desk.js'), { briefing } = await import('./career.js');
  const q = s => document.querySelector(s), check = (ok, label) => { if (!ok) throw Error(label); };
  const home = q('#career-home-list').outerHTML, posts = q('#posts');
  const first = career.postings[0];
  first.salary_min_krw = career.policy.preferred_annual_krw = 42000000;
  first.salary_evidence_url = first.url + '/salary';
  first.deadline_at = first.end + 'T18:00:00+09:00';
  first.end = first.deadline_label = '';
  const draw = () => drawPrep(desk, state, briefing(career));
  const query = q('#posts-query'), filter = q('#posts-filter'), reset = q('#posts-reset');
  draw();
  check(q('#career-home-list .post') && !q('#career-home-list details'), 'brief home links');
  check(posts.querySelectorAll('.post').length === 5 && !q('#posts details').open, 'collapsed by default');
  check(q('#posts .post').href === first.url && q('#posts .deadline').textContent.includes('D-3'), 'original and deadline');
  q('#posts summary').click();
  const evidence = q('#posts .salary');
  check(evidence.href === first.salary_evidence_url && q('#posts .receipt').href === first.evidence_url, 'separate evidence');
  check([...posts.querySelectorAll('a')].every(a => a.target === '_blank' && a.relList.contains('noopener') && a.relList.contains('noreferrer')), 'safe links');
  for (const el of [query, filter, ...posts.firstElementChild.querySelectorAll('a,summary'), ...document.querySelectorAll('#month button')]) {
    check(el.offsetHeight >= 44 && el.offsetWidth >= 44, 'touch size ' + el.textContent);
  }
  evidence.focus(); first.title += ' ' + 'LongTitle'.repeat(10); draw();
  check(q('#posts details').open && document.activeElement === q('#posts .salary'), 'retain focused evidence after update');
  check(document.documentElement.scrollWidth <= window.screen.width, 'long title fits');
  query.focus(); query.value = 'LongTitle'; query.dispatchEvent(new Event('input'));
  check(document.activeElement === query && posts.children.length === 1 && q('#posts details').open, 'search keeps focus and disclosure');
  filter.focus(); filter.value = 'salary_unknown'; filter.dispatchEvent(new Event('change'));
  check(document.activeElement === filter && /0개.*5개/.test(q('#posts-status').textContent) && /조건에 맞는/.test(posts.textContent), 'filtered empty state');
  check(reset.offsetHeight >= 44 && reset.offsetWidth >= 44, 'reset touch size');
  reset.click();
  check(document.activeElement === query && !query.value && filter.value === 'all' && reset.hidden, 'reset returns to search');
  check(!posts.lastElementChild.querySelector('.salary'), 'no salary evidence for unknown salary');
  const expired = briefing(career);
  expired.rows[0].deadline_at = new Date(Date.now() - 1000).toISOString();
  drawPrep(desk, state, expired);
  check(posts.children.length === 4 && q('#posts .post').href !== first.url, 'elapsed deadline disappears');
  const old = desk.prep.posts[0];
  old.checked_at = new Date(Date.now() - 36 * 3600000).toISOString();
  old.evidence_url = 'javascript:void(0)';
  drawPrep(desk, state, null);
  check(/PC 마지막 기록/.test(q('#posts-status').textContent) && /재확인/.test(posts.firstElementChild.textContent), 'stale PC record');
  check(!posts.firstElementChild.querySelector('.career-refs,.verified') && !posts.firstElementChild.textContent.includes('새 공고'), 'no stale or unsafe claims');
  drawPrep(null, state, null);
  check(/아직 읽지/.test(q('#posts-status').textContent), 'unavailable');
  drawPrep(null, state, briefing({ ...career, postings: [] }));
  check(/오늘 확인된 공고가 없어요/.test(posts.textContent), 'empty briefing');
  check(home === q('#career-home-list').outerHTML, 'prep leaves home alone');
}
// Also runs in the headless pipe test with the synthetic phone records.
function checkAskControls() {
  const ask = document.querySelector('#view-ask'), tabs = document.querySelector('#tabs');
  const inside = e => e.getBoundingClientRect().bottom <= tabs.getBoundingClientRect().top;
  if (!inside(ask.querySelector('#send')) || !inside(ask.querySelector('#skill-label'))) throw Error('request actions below tabs');
  if (document.documentElement.scrollWidth > innerWidth) throw Error('request overflows');
  for (const el of ask.querySelectorAll('#ask-form :is(a,button,textarea,select,.picker,.check),#skill-label,#skills button')) {
    if (el.checkVisibility() && (el.offsetHeight < 44 || el.offsetWidth < 44)) throw Error('small request target ' + (el.id || el.textContent));
  }
}
const checks = {
  async 'saved skills are reachable by keyboard and leave sending to the user'() {
    for (const width of [320, 390, 430]) {
      const page = await open('files', { width, hash: '#ask' });
      const writes = [];
      page.on('request', r => { if (r.method() === 'PUT') writes.push(r.url()); });
      await page.waitForSelector('#skill-label:visible');
      await page.evaluate(checkAskControls);
      await page.focus('#skill-label'); await page.keyboard.press('Enter');
      await page.waitForSelector('#skills button:visible'); await page.evaluate(checkAskControls);
      await page.keyboard.press('Tab'); assert.ok(await page.isVisible('#skills button:focus-visible'));
      await page.keyboard.press('Enter');
      assert.ok(await page.isVisible('#task:focus')); assert.equal(await page.inputValue('#mode'), 'codex');
      assert.ok(!await page.isVisible('#skills button'));
      await page.go('ask/saved'); await page.waitForSelector('#skill-label:focus');
      assert.ok(await page.isVisible('#skills button'));
      assert.deepEqual(writes, []);
      await page.end();
    }
  },
  async 'prep postings keep their evidence, focus and counts on phones'() {
    const { records } = await import('./neo-phone-fixture.mjs');
    for (const width of [320, 390, 430]) {
      const page = await open('normal', { width });
      await page.waitForSelector('#career-home-list .post');
      await page.go('prep/career');
      await page.evaluate(checkPrepPosts, records());
      await page.end();
    }
  },
  async 'every screen fits, starts at the top and has touchable controls'() {
    await Promise.all([320, 360, 390, 600].map(async width => {
      const page = await open('busy', { width }); await page.waitForSelector('#phone-focus:visible');
      for (const at of ['home', 'jobs', 'job/41', 'job/40', 'job/38', 'job/37', 'ask', 'notes', 'search', 'lab', 'lab/insight', 'lab/research', 'lab/radar', 'lab/github', 'report/2026-12-27-gh-tiny-etl', 'news', 'prep', 'prep/t/cs', 'guide', 'guide/research', 'guide/make', 'guide/experiment']) {
        await page.go(at);
        const seen = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, top: scrollY,
          small: [...document.querySelectorAll('button,main a,select,nav a')].filter(e => e.offsetParent && !e.closest('#scope,#when-bars,p.muted,article') && e.getBoundingClientRect().height < 38).map(e => e.id || e.textContent.slice(0, 20)) }));
        assert.ok(seen.wide <= 0, `${at} at ${width} is ${seen.wide}px too wide`); assert.equal(seen.top, 0, at); assert.deepEqual(seen.small, [], at);
      }
      await page.end();
    }));
  },
  async 'the map answers a touch, opens an analysis as a card and copes with little'() {
    await Promise.all([320, 390, 600].map(async width => {
      const page = await open('busy', { width }); await page.waitForSelector('#phone-focus:visible'); await page.go('lab/insight'); await page.waitForSelector('#insight .ball.on');
      assert.equal(await page.locator('#insight .ball').count(), 12); assert.match(await page.text('#insight'), /가장 많아요[\s\S]*추정[\s\S]*두 곳에 모두 많아요/); assert.doesNotMatch(await page.text('#insight'), /undefined|NaN|null|\[object/);
      assert.equal(await page.evaluate(() => { const b = [...document.querySelectorAll('#insight .ball .name')].map(e => ({ ball: e.closest('.ball'), ...e.getBoundingClientRect().toJSON() })); return b.some((p, i) => p.left < 0 || p.right > innerWidth || b.some((q, j) => j > i && p.ball !== q.ball && p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1 && Math.abs(p.top - q.top) > .5)); }), false, 'names stay apart and on the screen');
      await page.locator('#insight .ball[aria-label^="MCP,"]').dispatchEvent('click'); assert.match(await page.text('#insight .ins-side h3'), /^MCP$/);
      await page.locator('#insight .ins-link').first().tap(); await page.waitForSelector('#job-card .ins-dial'); assert.match(await page.text('#job-card'), /추정이에요[\s\S]*실험한다면[\s\S]*조심할 점/);
      assert.match(await page.text('#job-title'), /^도구를 잇는 규칙/); assert.ok(!await page.isVisible('#job-result')); await page.tap('#job-words summary'); assert.match(await page.text('#job-result'), /핵심 기술/);
      await page.go('job/37'); await page.waitForFunction(() => /옛 형식의/.test(document.querySelector('#job-result').textContent)); assert.ok(await page.isVisible('#job-result') && !await page.isVisible('#job-card') && !await page.isVisible('#job-words summary'));
      await page.end();
    }));
    const first = await open('normal'); await first.waitForSelector('#phone-focus:visible'); await first.go('lab/insight'); assert.match(await first.text('#insight'), /모으고 있어요[\s\S]*영상 2개, 저장소 0개/); await first.end();
    const old = await open('oldpc'); await old.waitForSelector('#phone-focus:visible'); await old.go('lab/insight'); assert.match(await old.text('#news-empty'), /새 버전/); await old.end();
  },
  async 'a request, a note, a repeat and the menus work by touch'() {
    const page = await open('normal'); await page.waitForSelector('#phone-focus:visible');
    await page.tap('#phone-focus a[href="#lab"]'); await page.waitForSelector('#lab-panel:visible'); assert.match(await page.text('#lab-title'), /자동 실험은 꺼져/);
    for (const tab of ['insight', 'research', 'radar', 'github', 'lab']) { await page.tap('#tab-' + tab); assert.equal(await page.getAttribute('#tab-' + tab, 'aria-selected'), 'true'); }
    await page.tap('#tab-radar'); await page.locator('#scope .mark').first().dispatchEvent('click'); assert.ok(await page.locator('#scope-pick .title').count());
    await page.reload(); await page.waitForSelector('#radar:visible');                       // the address remembers the part
    assert.match(await page.text('#watch-title'), /아직 분석한 영상이 없어요/); assert.match(await page.text('#watch-text'), /확인하지 못해 자동 분석이/); assert.ok(!await page.isVisible('#watch-done'));
    await page.locator('#videos button').first().tap(); await page.waitForFunction(() => /^\[AI 기술 레이더\]/.test(document.querySelector('#task').value)); assert.ok(await page.isChecked('#web'));
    await page.tap('#tabs a[href="#home"]'); await page.tap('#phone-focus a[href="#lab/radar"]'); await page.waitForSelector('#radar:visible');
    await page.tap('#tab-github'); await page.locator('#repos button').first().tap(); await page.waitForFunction(() => /^GitHub 저장소 https/.test(document.querySelector('#task').value));
    await page.fill('#task', ''); await page.tap('#tabs a[href="#lab"]');
    await page.tap('#tab-research'); await page.tap('#research-source button:nth-child(2)'); await page.locator('#research-items summary').first().tap();
    assert.ok(await page.locator('#research-items details[open]').count());
    await page.tap('#tabs a[href="#home"]'); await page.fill('#quick-task', '표 하나'); await page.tap('#quick button');
    await page.waitForSelector('#view-ask:visible'); assert.equal(await page.inputValue('#task'), '표 하나');
    await page.selectOption('#mode', 'auto'); await page.tap('#send'); await page.waitForFunction(() => /보냈어요/.test(document.querySelector('#ask-note').textContent));
    await page.waitForFunction(() => /표 하나/.test(document.querySelector('#asked').textContent));
    await page.tap('#skill-label');
    await page.locator('#skills button').first().tap(); assert.ok((await page.inputValue('#task')).length > 5);
    assert.ok(await page.evaluate(() => document.activeElement === document.querySelector('#task') && !document.querySelector('#skill-box').open));
    await page.tap('#tabs a[href="#jobs"]'); await page.tap('#job-list a[href="#job/40"]'); await page.tap('#job-again');
    assert.match(await page.inputValue('#task'), /tiny-etl/);
    await page.go('home'); await page.fill('#view-home .jot textarea', '새 생각'); await page.tap('#view-home .jot button'); await page.waitForFunction(() => /새 생각/.test(document.querySelector('#notes-top').textContent));
    await page.go('notes'); await page.locator('#notes-open .words').last().tap(); assert.ok(await page.locator('#notes-open textarea').count());
    await page.go('search'); await page.fill('#q', '재실행'); await page.waitForFunction(() => document.querySelectorAll('#hits li').length === 1); await page.tap('#hits a'); await page.waitForSelector('#doc-text p');
    await page.go('prep'); await page.tap('#month-back'); await page.locator('#month button').nth(4).tap(); await page.fill('#posts-query', '회사 2'); assert.equal(await page.locator('#posts .post').count(), 1);
    const [room, head] = await page.evaluate(() => { scrollTo(0, 900); return ['#room', '.top'].map(s => document.querySelector(s).getBoundingClientRect()).map(r => [r.top, r.bottom]); });
    assert.ok(room[0] >= head[1] - 1, 'the menu of 준비 stays below the top bar');
    await page.go('home'); page.once('dialog', d => d.accept()); await page.tap('#forget'); await page.waitForSelector('#setup:visible');
    await page.end();
  },
  async 'the picture guide shows every job, and one press fills the request'() {
    const page = await open('normal'); await page.waitForSelector('#phone-focus:visible'); await page.tap('.stage .to-guide a'); await page.waitForSelector('.can-dial');
    const { JOBS, FIELDS } = await import('../docs/neo/guide.js'); let seen = 0;
    for (const f of FIELDS) { await page.locator('#can-tab-' + f.id).dispatchEvent('click'); assert.equal(await page.getAttribute('#can-tab-' + f.id, 'aria-selected'), 'true'); seen += await page.locator('.can-job .can-scene').count(); }
    assert.equal(seen, JOBS.length);
    for (const j of JOBS) { await page.go('guide/' + j.id); assert.equal(await page.text('.can-title'), j.name); assert.doesNotMatch(await page.text('#view-guide'), /undefined|\[object|NaN/, j.id); }
    await page.go('guide'); await page.evaluate(() => scrollTo(0, 500)); await page.waitForTimeout(80); await page.go('guide/learn'); assert.equal(await page.evaluate(() => scrollY), 0);
    await page.go('guide'); assert.ok(await page.evaluate(() => scrollY) > 300, 'back at the same place');
    await page.go('ask'); await page.fill('#task', '먼저 쓴 말'); await page.go('guide/essay'); await page.tap('.can-go'); await page.waitForSelector('#view-ask:visible');
    await page.waitForFunction(() => /^먼저 쓴 말\n\n\[지원 회사/.test(document.querySelector('#task').value)); assert.equal(await page.inputValue('#mode'), 'pair');
    assert.equal(await page.evaluate(() => { const t = document.querySelector('#task'); return t.value.slice(t.selectionStart, t.selectionEnd); }), '[지원 회사와 직무]');
    await page.go('guide/research'); await page.tap('.can-go'); await page.waitForFunction(() => document.querySelector('#mode').value === 'research'); assert.ok(await page.isChecked('#web'));
    await page.go('guide/videos'); await page.tap('.can-go'); await page.waitForSelector('#radar:visible'); await page.end();
    const off = await open('off'); await off.waitForSelector('#phone-focus:visible'); await off.go('guide/essay'); assert.match(await off.text('.can-status'), /PC를 켜면/); await off.go('guide/notes'); assert.match(await off.text('.can-status'), /지금 바로/); await off.end();
  },
  async 'what a real phone meets: no key, old key, PC off, nothing there, slow, dropped'() {
    await Promise.all([
      (async () => { const p = await open('normal', { key: false }); assert.ok(await p.isVisible('#setup')); assert.ok(!await p.isVisible('#tabs')); await p.go('prep'); assert.ok(await p.isVisible('#setup')); assert.match(await p.text('#key-note'), /준비 공간이 바로 열려요/); await p.end(); })(),
      (async () => { const p = await open('badkey'); await p.waitForFunction(() => /만료/.test(document.querySelector('#key-note').textContent)); await p.end(); })(),
      (async () => { const p = await open('expired'); await p.waitForSelector('#phone-focus:visible'); await p.go('job/41'); await p.waitForSelector('#setup:visible'); assert.match(await p.text('#key-note'), /새 키/); assert.equal(await p.locator('#job-result p').count(), 0); await p.end(); })(),
      (async () => { const p = await open('dropped'); await p.waitForSelector('#phone-focus:visible'); await p.go('job/41'); await p.waitForFunction(() => /응답하지 않아요/.test(document.querySelector('#job-result').textContent)); await p.go('home'); assert.ok(await p.isVisible('#phone-focus')); await p.end(); })(),
      (async () => { const p = await open('off'); await p.waitForSelector('#phone-focus:visible'); assert.equal(await p.text('#pc'), 'PC 꺼짐'); await p.go('lab'); assert.match(await p.text('#lab-title'), /PC가 꺼져/); await p.end(); })(),
      (async () => { const p = await open('lost'); await p.waitForSelector('#phone-focus:visible'); assert.equal(await p.text('#pc'), 'PC 소식 없음'); assert.match(await p.text('#doing-line'), /네오를 다시 열어/); await p.end(); })(),
      (async () => { const p = await open('empty'); await p.waitForSelector('#link-pc:visible'); assert.ok(!await p.isVisible('#phone-focus')); await p.go('lab'); await p.waitForFunction(() => /새 버전의 네오/.test(document.querySelector('#news-empty').textContent)); await p.end(); })(),
      (async () => { const p = await open('nodesk'); await p.waitForSelector('#phone-focus:visible'); await p.waitForFunction(() => /PC에서 네오를/.test(document.querySelector('#focus-lab-note').textContent)); await p.end(); })(),
      (async () => { const p = await open('busy'); await p.go('lab/radar'); await p.waitForSelector('#watch-done:visible'); assert.equal(await p.locator('#videos-done li').count(), 3); assert.match(await p.text('#watch-title'), /3개를 분석/); await p.end(); })(),
      (async () => { const p = await open('oldpc'); await p.go('lab'); await p.waitForSelector('#lab-panel:visible'); assert.match(await p.text('#lab-facts'), /알 수 없음/); await p.go('lab/radar'); assert.match(await p.text('#watch-text'), /아직 시작하지 못했어요/); await p.end(); })(),
      (async () => { const p = await open('slow'); await p.waitForSelector('#app:visible', { timeout: 9000 }); assert.equal(await p.text('#pc'), '확인하는 중'); await p.go('lab'); assert.match(await p.text('#news-empty'), /불러오는 중/); await p.waitForSelector('#lab-panel:visible', { timeout: 15000 }); await p.end(); })(),
    ]);
  },
  async 'the collecting period is chosen, sent and shown once the PC has it'() {
    const page = await open('period'), look = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForSelector('#phone-focus:visible'); await page.go('lab/radar'); await page.waitForSelector('#period-youtube:visible');
    const y = '#period-youtube', g = '#period-github';
    assert.match(await page.text(y), /2주 \(기본값\)/);
    await page.tap(y + ' [data-k=open]'); await page.tap(y + ' [data-k=d7]'); assert.match(await page.text(y + ' .period-effect'), /35개/);
    await page.tap(y + ' [data-k=d30]'); assert.match(await page.text(y + ' .period-effect'), /102개/);
    await page.tap(y + ' [data-k=dates]'); await page.fill(y + ' [data-k=start]', ''); assert.match(await page.text(y), /시작일을 골라/); assert.ok(await page.isDisabled(y + ' [data-k=save]'));
    await page.tap(y + ' [data-k=d30]'); await page.tap(y + ' [data-k=save]'); await page.waitForFunction(() => /PC가 곧 받아요/.test(document.querySelector('#period-youtube').textContent));
    await page.waitForTimeout(500); await look(); await page.waitForFunction(() => /최근 1개월/.test(document.querySelector('#period-youtube .period-now b').textContent) && !document.querySelector('#period-youtube .period-going'));
    await page.tap('#tab-github'); await page.tap(g + ' [data-k=open]'); await page.tap(g + ' [data-k=d90]'); assert.match(await page.text(g), /다음 수집부터/);
    await page.tap(g + ' [data-k=save]'); await page.waitForSelector(g + ' .period-going'); await page.waitForTimeout(500); await look(); await page.waitForSelector(g + ' .note'); assert.match(await page.text(g + ' .period-now b'), /최근 1주/);
    await page.go('ask'); assert.ok(!/접수됨/.test(await page.text('#asked')));
    await page.end();
    const old = await open('oldpc'); await old.waitForSelector('#phone-focus:visible'); await old.go('lab/radar'); await old.waitForSelector('#watch-title:visible'); assert.match(await old.text(y), /새 버전으로 바꾸면/); assert.equal(await old.locator(y + ' button').count(), 0); await old.end();
    const off = await open('off'); await off.waitForSelector('#phone-focus:visible'); await off.go('lab/radar'); await off.tap(y + ' [data-k=open]'); await off.tap(y + ' [data-k=d3]'); await off.tap(y + ' [data-k=save]');
    await off.waitForFunction(() => /PC를 켜면 바뀌어요/.test(document.querySelector('#period-youtube').textContent)); await off.end();
  },
  async 'deadlines stand on top, and an alert is turned on, tried, shown and turned off'() {
    const page = await open('alerts'), look = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    const has = (id, re) => page.waitForFunction(([i, r]) => new RegExp(r).test(document.querySelector(i).textContent), [id, re.source]);
    // The browser's own part (permission and the address from Google) does not exist in a test, so it is made up here.
    const fake = () => {
      let sub = null; window.gone = 0;
      Object.defineProperty(Notification, 'permission', { get: () => window.allowed || 'default' });
      Notification.requestPermission = async () => (window.allowed = window.answer || 'granted');
      PushManager.prototype.getSubscription = async () => sub;
      PushManager.prototype.subscribe = async o => (sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/made-up', options: { applicationServerKey: o.applicationServerKey.buffer }, unsubscribe: async () => { sub = null; window.gone++; }, toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/made-up', keys: { p256dh: 'p', auth: 'a' } }) });
    };
    await page.waitForSelector('#phone-focus:visible'); await page.evaluate(fake); await look();
    await page.waitForSelector('#due-home:visible'); assert.match(await page.text('#due'), /18:00까지/); await page.tap('#due-home a'); await page.waitForSelector('#deadlines:visible');
    assert.equal(await page.locator('#deadlines > li').count(), 2); assert.match(await page.text('#deadlines'), /예시전력[^]*18:00까지, 일찍 닫힐 수 있어요[^]*초안 열기[^]*시각은 공고에 없어요/);
    assert.match(await page.text('#apply'), /견본데이터/); assert.doesNotMatch(await page.text('#apply'), /예시전력/);
    await page.evaluate(() => { window.answer = 'denied'; }); await page.tap('#alerts [data-k=on]'); await has('#alerts', /알림이 막혀 있어요/);
    await page.evaluate(() => { window.answer = 'granted'; window.allowed = 'default'; }); await look(); await page.waitForSelector('#alerts [data-k=on]'); await page.tap('#alerts [data-k=on]');
    await has('#alerts', /켜는 중이에요/); await page.waitForTimeout(300); await look(); await has('#alerts', /알림이 켜져 있어요/); assert.match(await page.text('#alerts'), /다음 알림은 .*9:00이에요/); assert.ok(!await page.isVisible('#due-home'));
    const sent = site.seen.get('alerts').small[0]; assert.equal(sent.endpoint, 'https://fcm.googleapis.com/fcm/send/made-up'); assert.match(sent.device, /^[a-z0-9]{32}$/);
    await page.tap('#alerts [data-k=test]'); await has('#alerts', /PC가 곧 보내요/); await page.waitForTimeout(300); await look(); await has('#alerts', /시험 알림을 보냈어요/);
    await page.locator('#deadlines > li').first().getByText('지원했어요').tap(); await has('#deadlines', /PC에 전하는 중/); await page.waitForTimeout(300); await look(); await has('#deadlines', /아직 안 냈어요/);
    await page.go('ask'); assert.doesNotMatch(await page.text('#asked'), /접수됨/); await page.go('prep');
    await page.tap('#alerts [data-k=off]'); await page.waitForSelector('#alerts [data-k=on]'); assert.equal(await page.evaluate(() => window.gone), 1); await page.end();
    const off = await open('alertsoff'); await off.waitForSelector('#phone-focus:visible'); await off.evaluate(fake); await off.go('prep/deadlines'); await off.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await off.waitForSelector('#alerts [data-k=on]'); await off.tap('#alerts [data-k=on]'); await off.waitForFunction(() => /PC를 켜면 이어져요/.test(document.querySelector('#alerts').textContent)); await off.end();
    const old = await open('noalerts'); await old.waitForSelector('#phone-focus:visible'); await old.go('prep/deadlines'); assert.match(await old.text('#alerts'), /새 버전으로 바꾸면/); assert.match(await old.text('#apply'), /예시전력/); assert.ok(!await old.isVisible('#deadlines')); await old.end();
  },
  async 'a finished experiment opens as a report, and what the AI said stays apart from what was seen'() {
    const page = await open('busy'); await page.go('lab/lab'); await page.waitForSelector('#lab-reports:visible'); assert.equal(await page.locator('#lab-reports-list li').count(), 3);
    await page.locator('#lab-reports-list a').first().tap(); await page.waitForSelector('#view-report:visible');
    assert.match(await page.text('#report-meta'), /시험 통과, 판정 채택/); assert.match(await page.text('.measured'), /9\/10건/); assert.match(await page.text('.said'), /확인 전/); assert.equal(await page.getAttribute('.learns', 'data-on'), '1');
    await page.reload(); await page.waitForSelector('.measured:visible');                    // the address opens it again
    await page.tap('#view-report .back a'); await page.waitForSelector('#lab-panel:visible');
    await page.go('report/2026-12-19-not-run'); assert.match(await page.text('.learns'), /배울 결과가 없어요/); await page.go('report/none'); assert.match(await page.text('#report-body'), /찾지 못했어요/);
    await page.end();
    const old = await open('normal'); await old.go('lab/lab'); await old.waitForSelector('#lab-panel:visible'); assert.match(await old.text('#lab-reports'), /새 버전으로 바꾸면/); assert.ok(!await old.locator('#lab-reports-list a').count()); await old.end();
  },
  async 'photos and documents go with a request, and nothing is lost on a bad line'() {
    const page = await open('slowfiles', { width: 360 }); await page.waitForSelector('#phone-focus:visible'); await page.go('ask');
    await page.waitForSelector('#files-box:visible'); assert.ok(!await page.isVisible('#files-way'));
    const png = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 2600; c.height = 1300; const g = c.getContext('2d'); g.fillStyle = '#2a6'; g.fillRect(0, 0, 2600, 1300); g.fillStyle = '#fff'; g.font = '120px sans-serif'; g.fillText('made-up sheet', 200, 600); return c.toDataURL('image/png').split(',')[1]; });
    await page.setInputFiles('#photos', [{ name: 'image.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }]);
    await page.waitForSelector('#files img');
    await page.setInputFiles('#docs', [{ name: '지난달 표.csv', mimeType: 'text/csv', buffer: Buffer.from('달,값\n1월,3\n') }, { name: '옛 문서.hwp', mimeType: '', buffer: Buffer.from('x') }, { name: '앱.exe', mimeType: '', buffer: Buffer.from('x') }]);
    await page.waitForFunction(() => document.querySelectorAll('#files li').length === 2);
    assert.match(await page.text('#files-note'), /HWPX나 PDF/); assert.match(await page.text('#files-note'), /읽을 수 없는 종류/); assert.match(await page.text('#files-way'), /비공개 저장소/);
    assert.ok(await page.evaluate(() => { const i = document.querySelector('#files img'); return i.complete && i.naturalWidth === 2000; }), 'the photo is smaller and can be seen');
    assert.ok(!await page.evaluate(() => document.querySelector('#mode option[value=analyze]').disabled));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.fill('#task', '표를 발표 자료로'); await page.selectOption('#make', 'pptx'); await page.tap('#send');
    await page.waitForFunction(() => /그대로 있어요/.test(document.querySelector('#ask-note').textContent)); assert.equal(await page.locator('#files li').count(), 2);
    await page.tap('#send'); await page.waitForFunction(() => /보냈어요/.test(document.querySelector('#ask-note').textContent));
    assert.equal(await page.locator('#files li').count(), 0); assert.ok(!await page.isVisible('#files-way'));
    const box = site.seen.get('slowfiles'), sent = box.sent.at(-1);
    assert.equal(sent.make, 'pptx'); assert.deepEqual(sent.files.map(f => f.name), ['image.jpg', '지난달 표.csv']); assert.ok(sent.files[0].size <= 1048576);
    assert.deepEqual(box.refs, ['refs/heads/phone-files/' + sent.id]); assert.ok(box.blobs.at(-2).subarray(0, 3).equals(Buffer.from([255, 216, 255])));
    await page.end();
    const old = await open('normal'); await old.go('ask'); await old.waitForSelector('#files-old:visible'); assert.ok(!await old.isVisible('#files-box')); assert.ok(!await old.isVisible('#make-box')); await old.end();
  },
  async 'a finished file is fetched and saved, and a change asks for the next version'() {
    const page = await open('files'); await page.waitForSelector('#phone-focus:visible'); await page.go('job/41');
    await page.waitForSelector('#job-files li'); assert.match(await page.text('#job-files'), /PowerPoint, 82KB/); await page.locator('#job-files summary').first().tap(); assert.match(await page.text('#job-files'), /세 숫자로 보는/);
    const first = page.locator('#job-files>li').first().locator('button'); await first.tap(); await page.waitForFunction(() => /폰에 저장/.test(document.querySelector('#job-files button').textContent));
    const [down] = await Promise.all([page.waitForEvent('download'), first.tap()]); assert.equal(down.suggestedFilename(), '이번 주 배운 것.pptx');
    await page.locator('#job-files>li').nth(1).locator('button').tap(); await page.waitForFunction(() => /최근 파일만/.test(document.querySelector('#job-files').textContent));
    await page.fill('#change', '제목을 짧게'); await page.tap('#change-send'); await page.waitForFunction(() => /보냈어요/.test(document.querySelector('#change-note').textContent));
    const sent = site.seen.get('files').sent.at(-1); assert.equal(sent.parent, 41); assert.equal(sent.task, '제목을 짧게');
    await page.go('job/40'); await page.waitForTimeout(200); assert.ok(!await page.isVisible('#job-files')); assert.ok(!await page.isVisible('#job-change'));
    await page.end();
  },
  async 'a look that finds nothing new leaves the screen, an open entry and the practice tool alone'() {
    const page = await open('normal'); await page.waitForSelector('#phone-focus:visible'); await page.go('jobs');
    await page.evaluate(() => { document.querySelector('#job-list').firstChild.mine = 1; document.dispatchEvent(new Event('visibilitychange')); }); await page.waitForTimeout(700);
    assert.equal(await page.evaluate(() => document.querySelector('#job-list').firstChild.mine), 1);
    await page.end();
    // The tool opens only once this phone holds the prep content, so it is waited for, and half an answer is left in it.
    const prep = await open('practice'), looks = () => site.seen.get('practice').calls.filter(c => c === 'GET contents/state.json?state').length;
    await prep.waitForSelector('#phone-focus:visible'); await prep.go('prep/t/cs');
    const answer = prep.frameLocator('#practice-frame').locator('#answer'); await answer.waitFor({ timeout: 15000 }); await answer.fill('쓰던 답');
    await prep.evaluate(() => { document.querySelector('#practice-frame').mine = 1; });
    for (let i = 0; i < 2; i++) {
      const before = looks(); await prep.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await prep.waitForTimeout(700); assert.ok(looks() > before, 'it looked again');
      assert.equal(await prep.locator('#practice-frame').count(), 1); assert.equal(await prep.evaluate(() => document.querySelector('#practice-frame').mine), 1, 'the same frame'); assert.equal(await answer.inputValue(), '쓰던 답', 'what was being written stays');
    }
    await prep.end();
  },
  async 'a spoken time becomes a plan, and what came due is pressed away'() {
    const page = await open('plans'), look = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    const has = (id, re) => page.waitForFunction(([i, r]) => new RegExp(r).test(document.querySelector(i).textContent), [id, re.source]);
    await page.waitForSelector('#later-home:visible'); assert.match(await page.text('#later-home'), /예시전력 서류 내기/);
    await page.tap('#later-home .btn'); await page.waitForTimeout(300); await look(); await page.waitForSelector('#later-home', { state: 'hidden' });
    await page.go('ask'); assert.match(await page.text('#later-list'), /평일 오전 8시[^]*지난번 결과 보기/);
    await page.fill('#task', '내일 9시에 서류 내라고 알려 줘'); await page.waitForSelector('#later-card:visible');
    assert.match(await page.text('#later-card .later-when'), /내일 .*오전 9시/); assert.equal(await page.inputValue('#later-card [data-k=text]'), '서류 내기');
    await page.tap('#later-card [data-k=open]'); await page.waitForSelector('#later-card [data-k=time]');
    for (const width of [320, 390]) { await page.setViewportSize({ width, height: 844 }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the plan card fits ' + width); }
    await page.tap('#later-card [data-k=save]'); await has('#later-card', /알려 드릴게요/); assert.equal(await page.inputValue('#task'), '');
    const sent = site.seen.get('plans').sent.find(r => r.act === 'add'); assert.deepEqual([sent.kind, sent.text, sent.hhmm, sent.repeat], ['tell', '서류 내기', '09:00', '']);
    await page.waitForTimeout(300); await look(); await page.waitForFunction(() => { const t = document.querySelector('#later-list').textContent; return /서류 내기/.test(t) && !/PC에 전하는 중/.test(t); });
    await page.fill('#task', '내일 9시에 거절될 일 알려 줘'); await page.tap('#later-card [data-k=save]'); await page.waitForTimeout(300); await look(); await page.waitForSelector('#later-refused:visible'); assert.match(await page.text('#later-refused'), /다시 예약해 주세요/);
    await page.fill('#task', '어제 모은 공고를 정리해 줘'); assert.ok(!await page.locator('#later-card .later-when').count());
    await page.end();
    const old = await open('normal'); await old.waitForSelector('#phone-focus:visible'); await old.go('ask'); await old.fill('#task', '내일 9시에 서류 내라고 알려 줘'); assert.ok(!await old.isVisible('#later-card') && !await old.isVisible('#later-open')); await old.end();
  },
  async 'one question is answered at home or on its own job, by a choice or in words'() {
    const page = await open('asks'); await page.waitForSelector('#ask-home:visible');
    assert.match(await page.text('#ask-home'), /어느 자리의 면접인가요[^]*답이 없으면/);
    for (const width of [320, 390]) { await page.setViewportSize({ width, height: 844 }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the question fits ' + width); }
    await page.tap('#ask-home .ask-task'); await page.waitForSelector('#ask-job:visible'); await page.go('home');
    await page.tap('#ask-home [data-k=o1]'); await page.waitForFunction(() => /PC에 전하는 중/.test(document.querySelector('#ask-home').textContent));
    const picked = site.seen.get('asks').sent[0]; assert.deepEqual([picked.act, picked.job, picked.pick], ['answer', 42, 1]); await page.end();
    const wait = await open('askswait', { hash: '#job/42' }); await wait.waitForSelector('#ask-job:visible'); assert.match(await wait.text('#ask-job'), /답을 주실 때까지/);
    assert.ok(await wait.isDisabled('#ask-job [data-k=go]')); await wait.fill('#ask-job [data-k=text]', '이번 주 메모요'); await wait.tap('#ask-job [data-k=go]');
    await wait.waitForFunction(() => /PC에 전하는 중/.test(document.querySelector('#ask-job').textContent)); assert.equal(site.seen.get('askswait').sent[0].text, '이번 주 메모요'); await wait.end();
    const off = await open('asksoff'); await off.waitForSelector('#ask-home:visible'); await off.tap('#ask-home [data-k=stop]'); await off.waitForFunction(() => /PC를 켜면 전해져요/.test(document.querySelector('#ask-home').textContent)); await off.end();
  },
};
let bad = 0;
await Promise.all(Object.entries(checks).map(async ([name, run]) => { try { await run(); console.log('ok  ', name); } catch (e) { bad++; console.log('FAIL', name, '\n', e.message.slice(0, 900)); } }));
await browser.close(); site.close(); process.exit(bad ? 1 : 0);
