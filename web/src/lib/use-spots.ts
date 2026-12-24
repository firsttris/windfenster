/**
 * The viewer's spots: with an account on the server, the same on every device; without one in
 * this browser. Those kept in the browser move to the account at the next sign-in.
 */
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import type { Favorite } from '@/bindings/Favorite';
import type { FavoriteInput } from '@/bindings/FavoriteInput';
import { favoritesQuery, meQuery, send } from './api';
import { usePref } from './prefs';
import { changedSpot, missingIn, parseSpots, type SpotChange, withSpot } from './spots';

const KEY = 'wf.spots';

export interface Spots {
  /** Empty until they are there */
  spots: Favorite[];
  ready: boolean;
  /** They belong to an account, so they can have alarms */
  account: boolean;
  add: (input: FavoriteInput) => Promise<void>;
  change: (id: number, change: SpotChange) => Promise<void>;
  remove: (id: number) => Promise<void>;
}

const cache = (client: QueryClient, next: (list: Favorite[]) => Favorite[]) =>
  client.setQueryData(favoritesQuery.queryKey, (list) => next(list ?? []));

export function useSpots(): Spots {
  const me = useQuery(meQuery);
  const account = Boolean(me.data);
  const client = useQueryClient();
  const server = useQuery({ ...favoritesQuery, enabled: account });
  const [stored, setStored] = usePref(KEY);
  const local = useMemo(() => parseSpots(stored), [stored]);

  if (account) {
    return {
      account,
      spots: server.data ?? [],
      ready: !server.isPending,
      add: async (input) => {
        const added = await send<Favorite>('POST', '/favorites', input);
        cache(client, (l) => [...l, added]);
      },
      change: async (id, change) => {
        const changed = await send<Favorite>('PUT', `/favorites/${id}`, change);
        cache(client, (l) => l.map((f) => (f.id === id ? changed : f)));
      },
      remove: async (id) => {
        await send('DELETE', `/favorites/${id}`);
        cache(client, (l) => l.filter((f) => f.id !== id));
      },
    };
  }
  const keep = async (list: Favorite[]) => setStored(list.length ? JSON.stringify(list) : null);
  return {
    account,
    spots: local,
    ready: !me.isPending,
    add: (input) => keep(withSpot(local, input)),
    change: (id, change) => keep(changedSpot(local, id, change)),
    remove: (id) => keep(local.filter((f) => f.id !== id)),
  };
}

/** Moves the spots of this browser to the account signed in. Used once, by the root, so that no
 * spot goes twice: they leave the browser first, and what the server did not take comes back. */
export function useMoveSpots() {
  const me = useQuery(meQuery);
  const client = useQueryClient();
  const server = useQuery({ ...favoritesQuery, enabled: Boolean(me.data) });
  const [stored, setStored] = usePref(KEY);
  useEffect(() => {
    if (!me.data || !server.data || stored === null) return;
    setStored(null);
    const missing = missingIn(server.data, parseSpots(stored));
    void Promise.allSettled(missing.map((f) => send<Favorite>('POST', '/favorites', f))).then((results) => {
      const added = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
      const left = missing.filter((_, i) => results[i].status === 'rejected');
      if (added.length) cache(client, (l) => [...l, ...added]);
      // Kept for the next visit: tried again right away they would only fail again
      if (left.length) keepForLater(left);
    });
  }, [me.data, server.data, stored, setStored, client]);
}

function keepForLater(left: FavoriteInput[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(left.reduce(withSpot, [] as Favorite[])));
  } catch {
    // No storage: they were only in memory anyway
  }
}
