import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { noteAge, shareUnlessOld, shownSince } from './offline';

const kept = (at: number) => new Headers({ 'x-stored-at': String(at) });

/** Queries on the screen with the answers given, by key */
function showing(answers: Record<string, unknown>) {
  const client = new QueryClient();
  for (const [key, data] of Object.entries(answers)) {
    client.setQueryData([key], data);
    new QueryObserver(client, { queryKey: [key], queryFn: () => data, staleTime: Infinity }).subscribe(() => {});
  }
  return client.getQueryCache().getAll();
}

describe('the last state kept', () => {
  it('is dated by the oldest answer on the screen', () => {
    const station = { a: 1 };
    const live = { b: 1 };
    noteAge(station, kept(2_000));
    noteAge(live, kept(1_000));
    expect(shownSince(showing({ station, live }))).toBe(1_000);
    expect(shownSince(showing({ station, live: { b: 1 } }))).toBe(2_000);
    expect(shownSince(showing({ station: { a: 1 } }))).toBeNull();
  });

  it('counts only what is taken for current, and only while shown', () => {
    const old = [1];
    noteAge(old, kept(1_000));
    expect(shownSince(showing({ favorites: old }))).toBeNull();
    const client = new QueryClient();
    client.setQueryData(['station'], old);
    expect(shownSince(client.getQueryCache().getAll())).toBeNull();
  });

  it('keeps equal answers identical, but no old one for a new one', () => {
    const before = { a: [1] };
    expect(shareUnlessOld(before, { a: [1] })).toBe(before);
    const old = { a: [1] };
    noteAge(old, kept(1_000));
    const fresh = { a: [1] };
    expect(shareUnlessOld(old, fresh)).toBe(fresh);
    expect(shareUnlessOld(before, old)).toBe(old);
  });
});
