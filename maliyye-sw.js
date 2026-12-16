// Maliyyə PWA — yalnız quraşdırma üçün; məlumat həmişə şəbəkədən gəlir (keş yoxdur)
self.addEventListener('install',function(){self.skipWaiting();});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim());});
self.addEventListener('fetch',function(){});
