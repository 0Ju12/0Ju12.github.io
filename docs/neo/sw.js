// The only thing this part does: show the alert that the owner's PC sent, also while the page is closed. The text comes
// encrypted for this phone. It keeps nothing, reads no key and does not touch how the page itself is loaded.
const HOME = new URL('./', self.location.href);
const line = (v, max) => (typeof v === 'string' ? v : '').slice(0, max);
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('push', e => {
  let note = {};
  try { note = e.data.json() || {}; } catch { /* a plain reminder below */ }
  e.waitUntil(self.registration.showNotification(line(note.title, 80) || '네오에서 지원 마감을 확인해 주세요', {
    body: line(note.body, 400), tag: line(note.tag, 40) || 'due', renotify: true, lang: 'ko', icon: 'icon-180.png', badge: 'badge-96.png',
    data: { go: /^#(job\/\d{1,9}|[a-z]{1,12}(\/[a-z]{1,12})?)$/.test(note.go) ? note.go : '#home' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const go = e.notification.data?.go || '#home';
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find(c => c.url.split('#')[0].replace(/index\.html$/, '') === HOME.href);
    if (!open) return self.clients.openWindow(HOME.href + go);
    open.postMessage({ go });
    return open.focus();
  })());
});
