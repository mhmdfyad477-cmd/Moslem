const CACHE_NAME = 'muslim-pwa-v6';
const SCOPE_BASE = new URL('./', self.location.href).href;

const scopedUrl = (path) => new URL(path, SCOPE_BASE).href;

const CORE_ASSETS = [
  scopedUrl('./'),
  scopedUrl('./index.html'),
  scopedUrl('./admin.html'),
  scopedUrl('./manifest.json'),
  scopedUrl('./quran.json'),
  scopedUrl('./icon.svg'),
  scopedUrl('./pwa-192x192.png'),
  scopedUrl('./pwa-512x512.png'),
  scopedUrl('./pwa-maskable-512x512.png'),
  scopedUrl('./apple-touch-icon.png'),
];

const BYPASS_HOSTS = [
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'accounts.google.com',
  'apis.google.com',
  'googletagmanager.com',
  'google-analytics.com',
  'firebase.googleapis.com',
  'firebaseinstallations.googleapis.com',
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
    pathname.includes('/assets/') ||
    pathname.endsWith('/quran.json') ||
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
              (await caches.match(scopedUrl('./admin.html'))) ||
              (await caches.match(scopedUrl('./index.html'))) ||
              Response.error()
            );
          }
          return (
            (await caches.match(scopedUrl('./index.html'))) ||
            (await caches.match(scopedUrl('./'))) ||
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

  // Other same-origin requests: network-first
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
