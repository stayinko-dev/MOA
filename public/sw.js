/* MOAFANS service worker: app-shell cache + offline fallback.
   API and auth traffic (Supabase) is never cached, so members always see
   live data and no private response is stored on the device. */
const CACHE = 'moa-shell-v5';
const SHELL = ['./', './index.html', './manifest.webmanifest', './offline.html',
  './icons/icon-192.svg', './icons/icon-512.svg', './robots.txt', './sitemap.xml'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Never intercept cross-origin requests (Supabase API, storage, auth).
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Network-first so deploys land at once; offline, serve the cached
    // app shell (already-loaded screens stay readable) and only fall
    // back to the offline page when no shell was ever cached.
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put('./index.html', copy));
        }
        return response;
      }).catch(async () => (await caches.match('./index.html'))
        || caches.match('./offline.html')),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(() => cached);
      return cached || network;
    }),
  );
});

// Web Push (push & reminders unit). Payloads are JSON
// { title, body, url }; anything else falls back to a generic MOAFANS
// notification so a malformed payload never shows raw data.
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }
  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'MOAFANS';
  const body = typeof payload.body === 'string' ? payload.body : '';
  const url = typeof payload.url === 'string' && payload.url ? payload.url : './';
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: './icons/icon-192.svg',
      badge: './icons/icon-192.svg',
      data: { url },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(
    (event.notification.data && event.notification.data.url) || './',
    self.registration.scope,
  ).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if ('focus' in client) {
            if ('navigate' in client) client.navigate(target);
            return client.focus();
          }
        }
        return self.clients.openWindow(target);
      }),
  );
});
