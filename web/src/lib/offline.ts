/**
 * The last state without reception: the service worker (web/public/sw.js) answers with what it
 * kept when the network fails or takes too long, stamped with the time it was stored. This module
 * knows which answers are such old ones, so the app can say so.
 */
import { type Query, type QueryClient, replaceEqualDeep } from '@tanstack/react-query';

/** The worker's store of answers, dropped at sign-out */
const DATA_CACHE = 'wf-data-v1';
/** What a reader takes for current; the account or the operator's banner do not count */
const DATED = ['station', 'point', 'live', 'outlook'];

/** Answers that came from the store, with the time they were stored (ms) */
const storedAt = new WeakMap<object, number>();

/** Remembers an answer as an old one, when its headers say so. */
export function noteAge(data: unknown, headers: Headers) {
  const at = Number(headers.get('x-stored-at'));
  if (at > 0 && typeof data === 'object' && data !== null) storedAt.set(data, at);
}

const isOld = (data: unknown) => typeof data === 'object' && data !== null && storedAt.has(data);

/** Keeps equal answers identical, as TanStack Query does, but never an old one for a new one or the
 * other way round: that would mix up what `noteAge` knows. */
export function shareUnlessOld(before: unknown, after: unknown): unknown {
  return isOld(before) || isOld(after) ? after : replaceEqualDeep(before, after);
}

/** When the oldest answer on the screen was stored (ms); null when all are the network's. */
export function shownSince(queries: readonly Query[]): number | null {
  const times = queries
    .filter((q) => q.isActive() && DATED.includes(String(q.queryKey[0])))
    .flatMap(({ state: { data } }) => (typeof data === 'object' && data !== null ? (storedAt.get(data) ?? []) : []));
  return times.length ? Math.min(...times) : null;
}

/** Nothing of an account stays on the device once it signed out: the worker drops its store, and
 * keeps nothing it asked for before. Without a worker the page drops it. */
export async function forgetKept(): Promise<void> {
  const worker = globalThis.navigator?.serviceWorker?.controller;
  const told = worker ? await tellToForget(worker) : false;
  if (!told && 'caches' in globalThis) await caches.delete(DATA_CACHE).catch(() => false);
}

function tellToForget(worker: ServiceWorker): Promise<boolean> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => resolve(true);
    setTimeout(() => resolve(false), 1_000);
    worker.postMessage({ forget: true }, [port2]);
  });
}

/** What a write under a path changes, of the answers the worker keeps */
const CHANGED_BY: Record<string, string[]> = {
  favorites: ['favorites', 'alarms'],
  alarms: ['alarms'],
  gear: ['gear'],
  me: ['me'],
};
const waiting = new Map<string, ReturnType<typeof setTimeout>>();

/** After a write: has the worker keep the list as it is now, or the beach would show the one from
 * before. A moment later, so that several writes ask once, for the last state. */
export function keepAgain(path: string) {
  if (!globalThis.navigator?.serviceWorker?.controller) return;
  for (const list of CHANGED_BY[path.split('/')[1]] ?? []) {
    clearTimeout(waiting.get(list));
    waiting.set(
      list,
      setTimeout(() => void fetch(`/api/${list}`, { headers: { accept: 'application/json' } }).catch(() => {}), 300),
    );
  }
}

/** Asks again for what the page shows from the store. */
export function askAgain(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ refetchType: 'active', predicate: (q) => isOld(q.state.data) });
}

/** A slow answer or a restarting server gives no `online` event: while something old is on the
 * screen it is asked for again this often. */
const AGAIN_MS = 30_000;

/** Starts the worker and tells it what the page loaded before; back online, everything on the
 * screen is asked again. */
export function keepForOffline(queryClient: QueryClient) {
  if (!('serviceWorker' in navigator)) return;
  const refresh = () => void queryClient.invalidateQueries({ refetchType: 'active' });
  addEventListener('online', () => {
    refresh();
    // A first answer still on its way from the store is not asked anew by `refresh`
    setTimeout(() => void askAgain(queryClient), 3_000);
  });
  setInterval(() => void askAgain(queryClient), AGAIN_MS);
  // The first visit: what the page asked for before the worker took over is not kept yet
  if (!navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener('controllerchange', refresh, { once: true });
  }
  void navigator.serviceWorker
    .register('/sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then((reg) => reg.active?.postMessage({ assets: performance.getEntriesByType('resource').map((r) => r.name) }))
    // Private windows may refuse a worker: the app works without
    .catch(() => {});
}
