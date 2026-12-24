/**
 * The viewer's spots: with an account on the server, the same on every device; without one in
 * this browser. Those kept in the browser move to the account at the next sign-in.
 */
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import type { Favorite } from '@/bindings/Favorite';
import type { FavoriteInput } from '@/bindings/FavoriteInput';
import { api, favoritesQuery, meQuery, send } from './api';
import { pref, usePref } from './prefs';
import { changedSpot, moveSpots, parseSpots, type SpotChange, storedText, withSpot } from './spots';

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
  const keep = async (list: Favorite[]) => setStored(storedText(list));
  return {
    account,
    spots: local,
    ready: !me.isPending,
    add: (input) => keep(withSpot(local, input)),
    change: (id, change) => keep(changedSpot(local, id, change)),
    remove: (id) => keep(local.filter((f) => f.id !== id)),
  };
}

/** Moves the spots of this browser to the account signed in, once per sign-in. Used by the root
 * alone, and by one tab at a time, so that no spot goes twice. */
export function useMoveSpots() {
  const me = useQuery(meQuery);
  const client = useQueryClient();
  const signedIn = Boolean(me.data);
  useEffect(() => {
    if (!signedIn || pref.get(KEY) === null) return;
    const move = () =>
      moveSpots({
        account: () => api<Favorite[]>('/favorites'),
        add: (f) => send<Favorite>('POST', '/favorites', f),
        read: () => pref.get(KEY),
        write: (text) => pref.set(KEY, text),
      }).then(() => client.invalidateQueries({ queryKey: favoritesQuery.queryKey }));
    // Without the lock (plain http) at worst a spot is there twice; not reached: the next visit
    void (navigator.locks ? navigator.locks.request(KEY, move) : move()).catch(() => {});
  }, [signedIn, client]);
}
