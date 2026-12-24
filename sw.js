const CACHE_NAME = 'mental-age-v16-round-reading';
const ASSETS = [
  '/mental-age/',
  '/mental-age/index.html',
  '/mental-age/css/style.css?v=20261225a',
  '/mental-age/js/app.js?v=20261225a',
  '/mental-age/js/reading.js?v=20261225a',
  '/mental-age/js/i18n.js?v=20261225a',
  '/mental-age/js/locales/ko.json?v=20261225a',
  '/mental-age/js/locales/en.json?v=20261225a',
  '/mental-age/js/locales/ja.json?v=20261225a',
  '/mental-age/js/locales/zh.json?v=20261225a',
  '/mental-age/js/locales/hi.json?v=20261225a',
  '/mental-age/js/locales/ru.json?v=20261225a',
  '/mental-age/js/locales/es.json?v=20261225a',
  '/mental-age/js/locales/pt.json?v=20261225a',
  '/mental-age/js/locales/id.json?v=20261225a',
  '/mental-age/js/locales/tr.json?v=20261225a',
  '/mental-age/js/locales/de.json?v=20261225a',
  '/mental-age/js/locales/fr.json?v=20261225a',
  '/mental-age/manifest.json',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith('mental-age-') && k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.location.origin)) return;
  event.respondWith(
    caches.match(event.request).then(cached => {
      const fetched = fetch(event.request).then(response => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => cached);
      return cached || fetched;
    })
  );
});
