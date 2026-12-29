// Darts by Nico: hält eine Kopie der App auf dem Gerät, damit sie ohne Internet startet.
// Online kommt immer die neueste Version vom Server, die Kopie ist nur der Ersatz.
const CACHE = 'darts-offline';
const PAGE = new URL('./', self.registration.scope).href;
const EXTRAS = ['./darts-manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
    self.skipWaiting();
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        await cache.add(new Request(PAGE, { cache: 'reload' }));
        await Promise.allSettled(EXTRAS.map(file => cache.add(new Request(file, { cache: 'reload' }))));
    })());
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

async function fromNetwork(request, key, wait) {
    const cache = await caches.open(CACHE);
    const stored = await cache.match(key);
    const online = fetch(request).then(async response => {
        if (response.ok) await cache.put(key, response.clone());
        return response.ok || !stored ? response : stored;
    });
    if (!stored) return online;
    // Bei schlechtem Empfang nicht ewig warten
    const late = new Promise(resolve => setTimeout(resolve, wait, stored));
    return Promise.race([online.catch(() => stored), late]);
}

async function soundFile(request) {
    const cache = await caches.open(CACHE);
    const stored = await cache.match(request.url);
    if (stored) return stored;
    const response = await fetch(request);
    if (response.ok) await cache.put(request.url, response.clone());
    return response;
}

self.addEventListener('fetch', event => {
    const { request } = event;
    const url = new URL(request.url);
    // Die Suche nach Updates muss immer den Server fragen
    if (request.method !== 'GET' || url.origin !== self.location.origin || request.cache === 'no-store') return;
    const path = url.origin + url.pathname;
    if (path === PAGE || path === `${PAGE}index.html`) event.respondWith(fromNetwork(request, PAGE, 3500));
    else if (path.endsWith('.mp3')) event.respondWith(soundFile(request));
    else event.respondWith(fromNetwork(request, path, 3500));
});
