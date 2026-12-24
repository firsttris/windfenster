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

/** Nothing of an account stays on the device once it signed out. */
export async function forgetKept(): Promise<void> {
  if ('caches' in globalThis) await caches.delete(DATA_CACHE).catch(() => false);
}

/** Starts the worker and tells it what the page loaded before; back online, everything on the
 * screen is asked again. */
export function keepForOffline(queryClient: QueryClient) {
  if (!('serviceWorker' in navigator)) return;
  addEventListener('online', () => void queryClient.invalidateQueries({ refetchType: 'active' }));
  void navigator.serviceWorker
    .register('/sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then((reg) => reg.active?.postMessage({ assets: performance.getEntriesByType('resource').map((r) => r.name) }))
    // Private windows may refuse a worker: the app works without
    .catch(() => {});
}
