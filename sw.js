const CACHE_NAME = 'darts-by-nico-v2.0.0';
const APP_SHELL = ['./', './manifest.webmanifest', './icon.svg'];
const OPTIONAL_ASSETS = [
    new Request('https://cdn.tailwindcss.com/', { mode: 'no-cors' }),
    new Request('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap', { mode: 'no-cors' })
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(APP_SHELL))
            .then(cache => Promise.all(OPTIONAL_ASSETS.map(request =>
                fetch(request)
                    .then(response => cache.put(request, response))
                    .catch(error => console.warn('CDN-Ressource wird zunächst nur online geladen.', error))
            )))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys
                .filter(key => key.startsWith('darts-by-nico-') && key !== CACHE_NAME)
                .map(key => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then(async response => {
                    const copy = response.clone();
                    await caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
                    return response;
                })
                .catch(() => caches.match(request).then(cached => cached || caches.match('./')))
        );
        return;
    }

    event.respondWith((async () => {
        const cached = await caches.match(request);
        if (cached) return cached;

        try {
            const response = await fetch(request);
            if (response.ok || response.type === 'opaque') {
                const cache = await caches.open(CACHE_NAME);
                await cache.put(request, response.clone()).catch(error => {
                    console.warn('Offline-Ressource konnte nicht gespeichert werden.', error);
                });
            }
            return response;
        } catch (error) {
            if (url.origin !== self.location.origin) {
                return new Response('Diese Ressource ist offline nicht verfügbar.', {
                    status: 503,
                    statusText: 'Offline'
                });
            }
            throw error;
        }
    })());
});
