// AL-DAFTAR ULTRA-OFFLINE SERVICE WORKER (v11-FIX)
const CACHE_NAME = 'al-daftar-v11-stable';

const PRECACHE_ASSETS = [
    '/',
    '/login',
    '/transactions',
    '/settings',
    '/activate',
    '/manifest.json',
    '/icon-192.png',
    '/icon-512.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            console.log('[SW] Pre-caching v11 assets');
            return cache.addAll(PRECACHE_ASSETS);
        })
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
            );
        })
    );
    return self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // APIs always bypass cache
    if (url.pathname.startsWith('/api')) {
        return;
    }

    // NAVIGATION requests
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then((networkResponse) => {
                    const clone = networkResponse.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(request, clone));
                    return networkResponse;
                })
                .catch(() => {
                    return caches.match(request).then(cached => cached || caches.match('/'));
                })
        );
        return;
    }

    // STATIC ASSETS (Wait for it)
    event.respondWith(
        caches.match(request).then((cachedResponse) => {
            if (cachedResponse) return cachedResponse;

            return fetch(request).then((networkResponse) => {
                if (!networkResponse || networkResponse.status !== 200) return networkResponse;
                const clone = networkResponse.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(request, clone));
                return networkResponse;
            }).catch(() => null);
        })
    );
});
