// 파일 주고받기: what may be sent, under which name, and what of a finished file is shown. (Choosing and drawing are checked in neo-phone-browser.mjs.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
globalThis.document = { querySelector: () => ({}), querySelectorAll: () => [] };          // files.js puts its two pickers to work when it loads
const { problem, freeName, fingerprint, madeFiles, hasData, sizeText, isPhoto } = await import('../docs/neo/files.js');

test('the limits of the PC are said before anything is sent', () => {
  assert.equal(problem('공고.pdf', 4e6), ''); assert.match(problem('공고.pdf', 6e6), /5MB/); assert.match(problem('메모.txt', 2e6), /1MB/);
  assert.match(problem('이력서.hwp', 10), /HWPX나 PDF/); assert.match(problem('앱.exe', 10), /읽을 수 없는/); assert.match(problem('빈.csv', 0), /빈 파일/); assert.equal(problem('사진.jpg', 9e5, true), '');
  assert.match(problem('이름없음', 10), /읽을 수 없는/);
});
test('names stay readable, safe and different', () => {
  assert.equal(freeName('image.jpg', []), 'image.jpg'); assert.equal(freeName('image.jpg', ['image.jpg', 'image (2).jpg']), 'image (3).jpg');
  assert.equal(freeName('a/b\\c\u202egpj.exe', []), 'a b c gpj.exe'); assert.ok(freeName('가'.repeat(300) + '.pdf', []).length <= 100);
});
test('the fingerprint is the one git makes', async () => {
  for (const text of ['', 'hello', '달,값\n']) {
    const bytes = new TextEncoder().encode(text);
    assert.equal(await fingerprint(bytes), createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex'));
  }
});
test('only files that NEO can have made are offered', () => {
  const good = { id: 3, kind: 'docx', name: '보고서.docx', size: 2048, outline: ['요약', 5] };
  assert.deepEqual(madeFiles({ files: [good, { ...good, kind: 'exe' }, { ...good, id: '../x' }, null, { ...good, name: '' }] }), [{ ...good, outline: ['요약'] }]);
  assert.deepEqual(madeFiles({}), []); assert.deepEqual(madeFiles(null), []);
  assert.ok(hasData([{ name: 'a.CSV' }])); assert.ok(!hasData([{ name: 'a.pdf' }])); assert.equal(sizeText(84210), '82KB'); assert.ok(isPhoto({ name: 'x', type: 'image/heic' }));
});
