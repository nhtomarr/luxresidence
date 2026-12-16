// 360 Tur — quraşdırma üçün; məlumat həmişə şəbəkədən
self.addEventListener('install',function(){self.skipWaiting();});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim());});
self.addEventListener('fetch',function(){});
