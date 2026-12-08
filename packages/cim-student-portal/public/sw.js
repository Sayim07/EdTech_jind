// Shows a friendly page when there is no internet, and delivers notifications.
// Lessons, tests and account data are never stored by this file.
const CACHE = 'cimindia-offline-v3';
const KEEP = ['/offline.html', '/icons/icon-192.png'];

// The server may answer /offline.html with a redirect, and a browser refuses to show a redirected
// answer for a page (ERR_FAILED). So only the content is kept, in a fresh answer.
async function keep(cache, path) {
  const answer = await fetch(path, { cache: 'reload' });
  if (!answer.ok) throw new Error(`${path}: ${answer.status}`);
  await cache.put(path, new Response(await answer.blob(), { status: 200, headers: answer.headers }));
}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => Promise.all(KEEP.map((path) => keep(c, path)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

// One dropped connection is common on mobile and home networks: try once more before giving up
const load = (request) => fetch(request).catch(() => new Promise((done) => setTimeout(done, 800)).then(() => fetch(request)));

const offline = async () =>
  (await caches.match('/offline.html')) ||
  new Response('Could not reach CIM India. Check your connection and reload.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate') {
    event.respondWith(load(request).catch(offline));
  } else if (KEEP.includes(new URL(request.url).pathname)) {
    event.respondWith(fetch(request).catch(async () => (await caches.match(request)) || Response.error()));
  }
});

self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('Central Institute of Management', {
      body: 'There is something new for you. Open the app and tap the bell.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: 'cimindia-news',
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((open) => (open.length ? open[0].focus() : self.clients.openWindow('/'))),
  );
});
