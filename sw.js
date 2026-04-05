const CACHE_NAME = 'beaconsos-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/volunteer.html',
  '/admin.html',
  '/styles.css',
  '/app.js',
  '/volunteer.js',
  '/admin.js',
  '/firebase-config.js',
  '/manifest.json'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('Opened cache and caching static assets required for UI Shell.');
                return cache.addAll(ASSETS_TO_CACHE);
            })
    );
});

self.addEventListener('activate', (event) => {
    // Delete old caches
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
});

self.addEventListener('fetch', (event) => {
    // We let Firestore handle its own network requests via its persistence layer
    // For anything else (like our HTML/JS/CSS assets), cache first, then network fallback.
    // Specially intercept navigation requests.
    if (event.request.method !== 'GET') return;

    event.respondWith(
        caches.match(event.request)
            .then((cachedResponse) => {
                if (cachedResponse) {
                    return cachedResponse;
                }
                
                // If not in cache, try network
                return fetch(event.request).catch(() => {
                    // Specific fallback for navigation requests to show offline index
                    if (event.request.mode === 'navigate') {
                        return caches.match('/index.html');
                    }
                });
            })
    );
});
