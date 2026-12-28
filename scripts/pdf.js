// docs/resume*.html → 같은 이름의 PDF (A4 세로), docs/portfolio.html → docs/portfolio.pdf (A4 가로)  (사용: node scripts/pdf.js)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const root = path.resolve(__dirname, '..');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const name of ['resume', 'resume-1page', 'resume-en', 'resume-1page-en', 'resume-data', 'resume-ai', 'career']) {
    await page.goto('file://' + path.join(root, 'docs', name + '.html'), { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({ path: path.join(root, 'docs', name + '.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true });
    console.log(`✔ docs/${name}.pdf 생성 완료`);
  }
  // PDF 포트폴리오: 쪽(.page)마다 내용이 넘치면 잘려서 인쇄되므로, 넘친 쪽이 있으면 실패시킴
  await page.emulateMedia({ media: 'print' });
  await page.goto('file://' + path.join(root, 'docs', 'portfolio.html'), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const over = await page.evaluate(() => [...document.querySelectorAll('.page')].map((p, i) => {
    const box = p.getBoundingClientRect();
    const bad = [...p.querySelectorAll('*')].filter(e => {
      if (e.closest('.foot')) return false;
      const r = e.getBoundingClientRect();
      return r.height > 0 && (r.bottom > box.bottom - 9 * 3.78 + 1 || r.right > box.right + 1 || e.scrollHeight > e.clientHeight + 2 && getComputedStyle(e).overflow !== 'visible');
    });
    return bad.length ? `${i + 1}쪽: ${bad.slice(0, 3).map(e => e.className || e.tagName).join(', ')}` : null;
  }).filter(Boolean));
  if (over.length) { console.error('✗ portfolio.html 쪽 넘침 —\n  ' + over.join('\n  ')); process.exit(1); }
  await page.pdf({ path: path.join(root, 'docs', 'portfolio.pdf'), printBackground: true, preferCSSPageSize: true });
  console.log('✔ docs/portfolio.pdf 생성 완료');
  await browser.close();
})();
