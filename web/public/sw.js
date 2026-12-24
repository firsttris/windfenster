// Windfenster's service worker: shows the alarms the server sends as push messages and opens
// the spot when one is tapped. The server writes the text (crates/wf-alarm/src/text.rs); it
// arrives as JSON { title, body, url, tag }.
//
// It also keeps the last state for a beach without reception: the app itself, and the last answers
// for the places opened. The network always comes first; what is kept answers only when it fails
// or takes too long, with the time it was stored, and the app says so (web/src/lib/offline.ts).

const SHELL = 'wf-shell-v1';
const DATA = 'wf-data-v1';
/** With something kept, longer than this nobody waits for the network */
const PATIENCE_MS = 8_000;
const MAX_ASSETS = 150;
const MAX_ANSWERS = 80;
/** The answers worth keeping: the account's spots, and what their cards and pages show */
const KEPT = [
  /^\/api\/(me|site|favorites|alarms|gear|outlook|point|map\/stations|gauges\/near)$/,
  /^\/api\/stations\/[^/]+(\/(live|history|stats))?$/,
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(SHELL).then((c) => c.add('/')));
});
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

/** Keeps an answer under a key, stamped with the time, the oldest dropped beyond `max`. */
async function keep(name, key, response, max) {
  const headers = new Headers(response.headers);
  headers.set('x-stored-at', String(Date.now()));
  const cache = await caches.open(name);
  // Put anew at the end, so the first ones are those not used for longest
  await cache.delete(key, { ignoreVary: true });
  await cache.put(key, new Response(await response.blob(), { status: response.status, headers }));
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((k) => cache.delete(k)));
}

const kept = (name, key) => caches.open(name).then((c) => c.match(key, { ignoreVary: true }));

/** The network's answer; the one kept when it fails or takes longer than `PATIENCE_MS`. */
function networkFirst(event, name, key, max) {
  const network = fetch(event.request).then((res) => {
    const usable = res.ok && !res.redirected && res.status !== 204;
    // Signed out, or gone: what was kept is no longer true
    const refused = res.status === 401 || res.status === 403 || res.status === 404;
    const copy = usable ? res.clone() : null;
    const stored = copy
      ? keep(name, key, copy, max)
      : refused && caches.open(name).then((c) => c.delete(key, { ignoreVary: true }));
    // A full disk must not cost the answer
    event.waitUntil(Promise.resolve(stored).catch(() => {}));
    return res;
  });
  event.waitUntil(network.catch(() => {}));
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS)).then(() => kept(name, key));
  return Promise.race([network, late.then((r) => r ?? network)]).catch(async (e) => {
    const old = await kept(name, key);
    if (old) return old;
    throw e;
  });
}

/** Built files carry a hash of their content in the name: the one kept is always right. */
async function asset(event) {
  const old = await kept(SHELL, event.request);
  if (old) return old;
  const res = await fetch(event.request);
  if (res.ok) event.waitUntil(keep(SHELL, event.request, res.clone(), MAX_ASSETS).catch(() => {}));
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    // Every page is the same app; links the server answers itself stay with it
    if (!url.pathname.startsWith('/api/')) event.respondWith(networkFirst(event, SHELL, '/', MAX_ASSETS));
  } else if (url.pathname.startsWith('/assets/')) event.respondWith(asset(event));
  else if (KEPT.some((r) => r.test(url.pathname))) event.respondWith(networkFirst(event, DATA, request, MAX_ANSWERS));
});

// The files the page loaded before this worker took over
self.addEventListener('message', (event) => {
  const assets = Array.isArray(event.data?.assets) ? event.data.assets : [];
  const own = assets.filter((u) => new URL(u, self.location.origin).pathname.startsWith('/assets/'));
  event.waitUntil(
    caches
      .open(SHELL)
      .then((c) =>
        Promise.all(own.map(async (u) => (await c.match(u, { ignoreVary: true })) ?? c.add(u).catch(() => {}))),
      ),
  );
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Windfenster', {
      body: data.body || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      // A newer message about the same spot and day replaces the older one.
      tag: data.tag,
      renotify: Boolean(data.tag),
      data: { url: data.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => w.url.startsWith(self.location.origin));
      if (open) return open.navigate(url).then((w) => (w ?? open).focus());
      return self.clients.openWindow(url);
    }),
  );
});
