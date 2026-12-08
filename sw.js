/**
 * SERVICE WORKER - QBIK CÁTEDRA UNLaM v4.1 (PWA)
 * Cachea shell, compendios teóricos y bancos de ejercicios para acceso offline.
 */

const CACHE_NAME = 'qbik-catedra-v4.1';

const LOCAL_ASSETS = [
  './',
  './index.html',
  './styles.css?v=4.1',
  './styles.css',
  './manifest.json',
  './materias.js?v=4.1',
  './materias.js',
  './teoria_e1.js?v=2.4',
  './teoria_tc3.js?v=2.4',
  './teoria_ea1.js?v=2.4',
  './teoria_e2.js?v=2.4',
  './ejercicios.js',
  './ejercicios_tc3.js',
  './ejercicios_ea1.js',
  './ejercicios_e2.js',
  './js/icons.js?v=4.1',
  './js/supabase-config.js?v=3.1',
  './js/data-service.js?v=4.1',
  './js/sequence.js?v=4.1',
  './js/gamification.js?v=4.1',
  './js/pwa.js?v=4.1',
  './js/auth-ui.js?v=4.1',
  './js/gamification-ui.js?v=4.1',
  './js/admin-ui.js?v=4.1',
  './app.js?v=4.1',
  './logo-hz-dark.png',
  './logo-hz-white.png',
  './icons/icon-192.svg',
  './icons/icon-512.svg',
  './icons/icon-maskable.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        LOCAL_ASSETS.map((asset) =>
          cache.add(asset).catch(() => {})
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Nunca cachear tráfico hacia APIs de Supabase / Auth en tiempo real
  if (url.hostname.includes('supabase.co') || url.pathname.includes('/rest/v1/') || url.pathname.includes('/auth/v1/')) {
    return;
  }

  const isCdn = url.origin !== self.location.origin;
  if (isCdn) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        const fetchPromise = fetch(request)
          .then((response) => {
            if (response && (response.status === 200 || response.type === 'opaque')) {
              cache.put(request, response.clone()).catch(() => {});
            }
            return response;
          })
          .catch(() => null);

        return cached || (await fetchPromise) || new Response('', { status: 504, statusText: 'Offline' });
      })
    );
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy).catch(() => {}));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (await cache.match(request)) || (await cache.match('./index.html'));
        })
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const networkPromise = fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        return cached;
      }

      const networkResponse = await networkPromise;
      return networkResponse || (await cache.match('./index.html')) || new Response('', { status: 504 });
    })
  );
});
