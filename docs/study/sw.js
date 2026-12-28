// 옛 준비 공간이 이 기기에 받아 둔 파일을 지우고 스스로 꺼짐. 준비 공간은 네오에 있음.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(names => Promise.all(names.filter(n => n.startsWith('study-')).map(n => caches.delete(n))))
  .then(() => self.registration.unregister())));
