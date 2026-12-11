const CACHE_NAME = 'bams-app-v17';
const FRESH_THEME_ASSETS = new Set([
  '/css/public-shell.css', '/css/home-desktop-layout.css', '/css/mobile-navigation.css',
  '/css/bam-brand-refresh.css', '/css/bam-design.css',
  '/css/catalog-light.css', '/css/site-footer.css', '/css/footer-fix.css', '/css/light-theme.css', '/css/light-standalone.css',
  '/css/portal-light.css', '/css/hosting.css', '/css/home-cinematic.css', '/css/site-upgrades.css', '/js/navigation.js', '/js/theme-init.js',
  '/js/demo-attribution.js', '/js/copyright-year.js', '/js/cookie-consent.js'
]);
const APP_SHELL = [
  '/',
  '/offline.html',
  '/css/light-theme.css?v=20261028-1',
  '/js/theme-init.js?v=20261028-1',
  '/site.webmanifest',
  '/css/style.css',
  '/images/app-icon-192.png',
  '/images/app-icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;

  if (requestUrl.pathname === '/checkout' || requestUrl.pathname === '/checkout.html') {
    event.respondWith(fetch(event.request, { cache: 'no-store' }));
    return;
  }

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() =>
        caches.match(event.request).then((cached) => cached || caches.match('/offline.html'))
      )
    );
    return;
  }

  if (['style', 'script'].includes(event.request.destination)) {
    event.respondWith(
      fetch(event.request, FRESH_THEME_ASSETS.has(requestUrl.pathname) ? { cache: 'no-cache' } : undefined)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  if (['image', 'font'].includes(event.request.destination)) {
    event.respondWith(
      caches.match(event.request).then((cached) =>
        cached || fetch(event.request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
      )
    );
  }
});
