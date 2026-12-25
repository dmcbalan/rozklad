// Спочатку мережа (щоб оновлення одразу доходили), без мережі — збережена копія сторінки
const CACHE = 'rozklad-v107';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const net = fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; });
  // точний збіг (з ?v=), щоб нова сторінка не взяла старий скрипт; без мережі — будь-яка збережена копія
  const slow = new Promise(ok => setTimeout(ok, 3000)).then(() => caches.match(e.request)).then(r => r || net);
  e.respondWith(Promise.race([net, slow]).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
// Push від FCM (нагадування про урок): дані в data — показуємо самі
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { notification: { body: e.data && e.data.text() } }; }
  const m = Object.assign({}, d.notification, d.data);
  e.waitUntil(self.registration.showNotification(m.title || 'Balan Study', { body: m.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: m.tag || 'balan', renotify: true, vibrate: [120, 60, 120], data: { url: m.url || './' } }));
});
// Натискання на системне сповіщення — відкрити (або показати) сайт
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(list => list.length ? list[0].focus() : clients.openWindow(url)));
});
