// Odeo Mail xidmət işçisi: app qabığı keşlənir (offline açılış), API heç vaxt keşlənmir
const V = 'pm-v44';
const SHELL = ['/', '/app.css?v=44', '/app.js?v=44', '/manifest.webmanifest', '/icon-192.png', '/icon-180.png', '/icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  const key = e.request.mode === 'navigate' ? '/' : e.request;
  // Əvvəl şəbəkə (həmişə təzə versiya), alınmasa keşdən
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && (e.request.mode === 'navigate' || /\.(css|js|png|svg|webmanifest)$/.test(u.pathname))) { const c = r.clone(); caches.open(V).then(ca => ca.put(key, c)); }
    return r;
  }).catch(() => caches.match(key)));
});

// Push: yeni məktub bildirişi
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (er) { d = { body: e.data && e.data.text() }; }
  const jobs = [self.registration.showNotification(d.title || 'Odeo Mail', { body: d.body || 'Yeni məktub', icon: '/icon-192.png', badge: '/icon-192.png', tag: d.tag || 'om', renotify: true, data: { url: d.url || '/' } })];
  if (typeof d.n === 'number' && self.navigator && navigator.setAppBadge) jobs.push(d.n ? navigator.setAppBadge(d.n).catch(() => {}) : navigator.clearAppBadge().catch(() => {}));
  e.waitUntil(Promise.all(jobs));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/', m = /[?&]m=(\d+)/.exec(url);
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(x => new URL(x.url).origin === location.origin);
    if (w) { if (m) w.postMessage({ open: m[1] }); return w.focus(); }
    return self.clients.openWindow(url);
  }));
});
