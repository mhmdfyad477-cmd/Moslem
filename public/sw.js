const CACHE_NAME = 'muslim-pwa-v4';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/admin.html',
  '/manifest.json',
  '/quran.json',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
];

const BYPASS_HOSTS = [
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'accounts.google.com',
  'apis.google.com',
];

function isDevOrInternalRequest(url) {
  const { pathname, search } = url;
  return (
    pathname.startsWith('/src/') ||
    pathname.startsWith('/@') ||
    pathname.startsWith('/node_modules/') ||
    pathname.startsWith('/_aistudio') ||
    pathname.startsWith('/__aistudio') ||
    pathname.endsWith('.ts') ||
    pathname.endsWith('.tsx') ||
    pathname.endsWith('.jsx') ||
    search.includes('v=') ||
    search.includes('t=')
  );
}

function isImmutableStaticAsset(url) {
  const { pathname } = url;
  return (
    pathname.startsWith('/assets/') ||
    pathname === '/quran.json' ||
    pathname.endsWith('.png') ||
    pathname.endsWith('.svg') ||
    pathname.endsWith('.woff2') ||
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS).catch(() => Promise.resolve());
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (BYPASS_HOSTS.some((host) => url.hostname.includes(host))) {
    return;
  }

  const isSameOrigin = url.origin === self.location.origin;
  const isFontOrigin =
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com';

  if (!isSameOrigin && !isFontOrigin) {
    return;
  }

  if (isSameOrigin && isDevOrInternalRequest(url)) {
    return;
  }

  // Navigation requests: network-first with offline cache fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && !response.redirected) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          if (url.pathname.endsWith('admin.html')) {
            return (
              (await caches.match('/admin.html')) ||
              (await caches.match('/index.html')) ||
              Response.error()
            );
          }
          return (
            (await caches.match('/index.html')) ||
            (await caches.match('/')) ||
            Response.error()
          );
        })
    );
    return;
  }

  // Immutable static assets & fonts: cache-first with safe fallback
  if (isImmutableStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (
              response &&
              !response.redirected &&
              (response.ok || response.type === 'opaque')
            ) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached || Response.error());

        return cached || networkFetch;
      })
    );
    return;
  }

  // Other same-origin requests (manifest, sw, html fragments): network-first
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && !response.redirected) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => (await caches.match(request)) || Response.error())
  );
});
