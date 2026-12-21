// Maliyyə PWA service worker — quraşdırma + push bildirişləri (keş yoxdur, məlumat həmişə şəbəkədən)
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function () {});

// Push bildirişi gələndə ekranda göstər (təsdiq sorğusu = möhkəm səs/vibrasiya)
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'Maliyyə', body: e.data ? e.data.text() : '' }; }
  var title = d.title || 'Maliyyə';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || '',
    icon: '/assets/maliyye/icon-192.png',
    badge: '/assets/maliyye/icon-192.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    requireInteraction: !!d.important,
    vibrate: d.important ? [300, 120, 300, 120, 300] : [180, 80, 180],
    data: { url: d.url || 'https://maliyye.pilothayat.az/' }
  }));
});

// Bildirişə toxunanda tətbiqi aç / fokusla
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || 'https://maliyye.pilothayat.az/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.url.indexOf('maliyye.pilothayat.az') >= 0 && 'focus' in c) {
        if (c.navigate) { c.navigate(url).catch(function () {}); }
        return c.focus();
      }
    }
    return self.clients.openWindow(url);
  }));
});
