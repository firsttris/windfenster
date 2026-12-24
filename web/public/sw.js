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

// let: counts the sign-outs, so that no answer asked for before one is kept after it
let generation = 0;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(SHELL).then((c) => c.add('/')));
});
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const isPage = (res) => (res.headers.get('content-type') ?? '').startsWith('text/html');

/** Keeps an answer under a key, stamped with the time, the oldest dropped beyond `max`. The put
 * replaces the one before in one step and at the end: a connection or a disk that fails costs
 * nothing kept, and the first keys are those not used for longest. */
async function keep(name, key, response, max, asked = generation) {
  const headers = new Headers(response.headers);
  headers.set('x-stored-at', String(Date.now()));
  // One entry per address, whatever the browser asked with
  headers.delete('vary');
  const body = await response.blob();
  const cache = await caches.open(name);
  if (asked !== generation) return;
  await cache.put(key, new Response(body, { status: response.status, headers }));
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((k) => cache.delete(k)));
}

const kept = (name, key) => caches.open(name).then((c) => c.match(key, { ignoreVary: true }));

/** The network's answer; the one kept when it fails or takes longer than `PATIENCE_MS`, its body
 * included: with one bar of reception the headers come and the rest does not. */
function networkFirst(event, name, key, max) {
  const asked = generation;
  const network = fetch(event.request).then(async (res) => {
    if (res.status === 200 && !res.redirected) {
      const whole = new Response(await res.blob(), { status: res.status, headers: res.headers });
      // Only the app's page is the app: a picture opened in a tab is not
      if (name === DATA || isPage(res)) {
        // A full disk must not cost the answer
        event.waitUntil(keep(name, key, whole.clone(), max, asked).catch(() => {}));
      }
      return whole;
    }
    // Signed out, or gone: what was kept is no longer true. The app stays, whatever page is missing.
    if (name === DATA && [401, 403, 404].includes(res.status)) {
      event.waitUntil(caches.open(name).then((c) => c.delete(key, { ignoreVary: true })));
    }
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
  if (old) {
    event.waitUntil(stillUsed(event.request, old.clone()).catch(() => {}));
    return old;
  }
  const res = await fetch(event.request);
  // Never a page under a script's name
  if (res.ok && !isPage(res)) {
    event.waitUntil(keep(SHELL, event.request, res.clone(), MAX_ASSETS).catch(() => {}));
  }
  return res;
}

/** Once the store fills up, a file used moves to its end, away from those dropped first. */
async function stillUsed(request, response) {
  const keys = await caches.open(SHELL).then((c) => c.keys());
  if (keys.length > MAX_ASSETS / 2) await keep(SHELL, request, response, MAX_ASSETS);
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

// From the page: the files it loaded before this worker took over; or that the account signed out
self.addEventListener('message', (event) => {
  if (event.data?.forget) {
    generation += 1;
    event.waitUntil(caches.delete(DATA).then(() => event.ports[0]?.postMessage('forgotten')));
    return;
  }
  const assets = Array.isArray(event.data?.assets) ? event.data.assets : [];
  const own = assets.filter((u) => new URL(u, self.location.origin).pathname.startsWith('/assets/'));
  const add = async (u) => {
    if (await kept(SHELL, u)) return;
    const res = await fetch(u);
    if (res.ok && !isPage(res)) await keep(SHELL, u, res, MAX_ASSETS);
  };
  event.waitUntil(Promise.all(own.map((u) => add(u).catch(() => {}))));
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
