const CACHE_NAME = 'task-app-shell-v4';
const SHELL_FILES = [
  './index.html',
  './manifest.json',
  './app-icon-192.png',
  './privacy.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(
        SHELL_FILES.map((url) =>
          fetch(url, { cache: 'no-cache' }).then((res) => {
            if (res && res.ok && !res.redirected) {
              return cache.put(url, res);
            }
          })
        )
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // ページ本体（/task-app/ や ?action=add 等）は './index.html' の1キーのみで管理
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match('./index.html');

        const networkPromise = fetch('./index.html', { cache: 'no-cache' })
          .then((res) => {
            if (res && res.ok && !res.redirected) {
              cache.put('./index.html', res.clone());
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }
        const netRes = await networkPromise;
        return netRes || Response.error();
      })
    );
    return;
  }

  // その他の同一オリジン静的ファイル
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const networkPromise = fetch(req)
        .then((res) => {
          if (res && res.ok && !res.redirected) {
            cache.put(req, res.clone());
          }
          return res;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkPromise);
        return cached;
      }
      const netRes = await networkPromise;
      return netRes || Response.error();
    })
  );
});
