// 네오 안의 준비 공간. 내용은 이 사이트에 없고, 네오가 비공개 저장소에서 이 기기로 받아 둔 것을 여기서 꺼내 보여 줌.
// 내용이 없는 기기에서는 이 폴더의 안내 화면(index.html)만 나옴. 공개 도구 파일(글꼴, 실습 도구)은 /study/ 것을 같이 씀. box/ 는 네오만 열 수 있는 잠긴 상자.
const BOX = 'neo-prep', HOME = new URL('./', self.location.href);
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
/* '/prep/notes/a.html?x' -> 'notes/a.html'; '' for anything that is not a page or file of this folder. */
function inside(address) {
  const u = new URL(address);
  if (u.origin !== HOME.origin || !u.pathname.startsWith(HOME.pathname)) return '';
  const rel = u.pathname.slice(HOME.pathname.length) || 'index.html';
  return rel === 'sw.js' ? '' : rel;
}
async function answer(request, rel) {
  const box = await caches.open(BOX), kept = await box.match(HOME.pathname + rel);
  if (kept) return kept;
  if (/^(lab|fonts)\/|^icon-\d+\.png$/.test(rel)) return fetch(HOME.origin + '/study/' + rel + new URL(request.url).search);
  return fetch(request);
}
self.addEventListener('fetch', e => {
  const rel = e.request.method === 'GET' ? inside(e.request.url) : '';
  if (rel) e.respondWith(answer(e.request, rel));
});
