// python scripts/build.py --strict 실행 후 node tests/evidence-browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const docs = path.resolve(__dirname, '../docs');

async function check(browser, en, width) {
  const file = en ? 'en.html' : 'index.html';
  const index = en ? 'evidence-en.json' : 'evidence.json';
  const page = await browser.newPage({
    viewport: { width, height: 844 }, hasTouch: width < 500,
    colorScheme: width < 500 ? 'dark' : 'light', reducedMotion: 'reduce'
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(10000);
  const base = 'https://portfolio.test/';
  let requests = 0, release, finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const delayed = new Promise(resolve => { release = resolve; });
  await page.route('**/*', async route => {
    const url = route.request().url();
    if (url === base + file) return route.fulfill({path: path.join(docs, file)});
    if (url !== base + index) return route.abort();
    requests++;
    if (requests === 1) {
      await delayed;
      return route.fulfill({status: 503});
    }
    if (requests === 2) return route.fulfill({json: [{}]});
    if (requests === 3) {
      await pending;
      return route.fulfill({path: path.join(docs, index)});
    }
    return route.fulfill({json: []});
  });

  const panel = page.locator('#evp');
  const retry = page.locator('#ev-retry');
  const skill = name => page.locator('.skills button.ev:visible').filter({hasText: name}).first();
  const python = skill(/^Python$/);
  const torch = skill(/^PyTorch$/);
  async function openPage() {
    await page.goto(base + file);
    const fold = page.locator('#skfold');
    if (!await fold.evaluate(el => el.open)) await fold.locator('summary').click();
  }
  await openPage();
  await torch.press('Enter');
  await page.waitForSelector('#ev-status:not(:empty)');
  assert.equal(await retry.isVisible(), false);
  await page.keyboard.press('Escape');
  assert.equal(await panel.isVisible(), false);
  assert.ok(await torch.evaluate(el => document.activeElement === el));

  // 이전 요청을 함께 기다려도 마지막에 고른 기술만 남아야 한다.
  await python.press('Enter');
  release();
  await retry.waitFor();
  assert.equal(requests, 1);
  assert.match(await page.innerText('#evt'), /Python/);
  assert.equal(await page.locator('#evt small').count(), 0);
  assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.keyboard.press('Tab');
  assert.ok(await retry.evaluate(el => document.activeElement === el));
  await page.keyboard.press('Enter');
  await retry.waitFor();
  assert.equal(requests, 2);
  if (width < 500) await retry.tap();
  else await retry.click();
  // 같은 기술을 닫고 다시 열어도 지연된 응답은 한 번만 그린다.
  await page.keyboard.press('Escape');
  await python.press('Enter');
  finish();
  await page.waitForSelector('#evl a');
  assert.equal(await page.locator('#evt small').count(), 1);
  assert.match(await page.innerText('#evt'), /Python/);
  assert.equal(await retry.isVisible(), false);
  assert.equal(Number(await page.innerText('#evt small')), await page.locator('#evl a').count());
  await page.click('#evx');
  assert.ok(await python.evaluate(el => document.activeElement === el));
  await torch.press('Enter');
  await page.waitForSelector('#evl a');
  assert.equal(requests, 3);

  // 정상적으로 받은 빈 목록은 오류 없이 0건으로 표시한다.
  await openPage();
  await python.press('Enter');
  await page.waitForSelector('#evt small');
  assert.equal(await page.innerText('#evt small'), '0');
  assert.equal(await retry.isVisible(), false);
  assert.equal(await page.locator('#evl a').count(), 0);
  assert.deepEqual(errors, []);
  await page.close();
  console.log(file, width, 'OK');
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
  try {
    for (const en of [false, true]) {
      for (const width of [390, 1280]) await check(browser, en, width);
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
