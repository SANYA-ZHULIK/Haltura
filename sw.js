const CACHE_NAME = 'levak-geo-v17';
const ASSETS = [
  './',
  './index.html',
  './manifest.json?v=17',
  './css/styles.css?v=17',
  './js/app.js?v=17',
  './js/utils.js',
  './js/storage.js',
  './js/geodesy.js',
  './assets/logo.png',
  './assets/logo-transparent.png?v=17',
  './assets/favicon.png',
  './assets/icon-180.png',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isNavigate = event.request.mode === 'navigate';
  const req = isNavigate ? fetch(event.request.url, { cache: 'no-cache' }) : fetch(event.request, { cache: 'no-cache' });

  event.respondWith(
    req
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => {
          if (cached) return cached;
          return isNavigate ? caches.match('./index.html') : Response.error();
        })
      )
  );
});
