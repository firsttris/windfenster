import { describe, expect, it } from 'vitest';
import type { Favorite } from '@/bindings/Favorite';
import type { FavoriteInput } from '@/bindings/FavoriteInput';
import { changedSpot, moveSpots, parseSpots, storedText, withSpot } from './spots';

const lake: FavoriteInput = { slug: null, lat: -33.865, lon: 8.081, name: 'See', sector: null, model: null };
const airpark: FavoriteInput = { slug: 'edsb', lat: 48.78, lon: 8.08, name: 'Airpark', sector: null, model: null };

describe('spots kept in the browser', () => {
  it('adds a place once, a point on the grid of the server', () => {
    const one = withSpot([], lake);
    expect(one).toEqual([{ ...lake, id: 1, lat: -33.87, lon: 8.08 }]);
    expect(withSpot(one, { ...lake, name: 'Nochmal' })).toEqual(one);
    expect(withSpot(one, airpark).map((f) => f.id)).toEqual([1, 2]);
  });

  it('changes the one meant, and reads back what it stored', () => {
    const spots = withSpot(withSpot([], lake), airpark);
    const sector = { from: 200, to: 300 };
    const changed = changedSpot(spots, 2, { name: ' Baden ', sector, model: 'mix' });
    expect(changed[0]).toEqual(spots[0]);
    expect(changed[1]).toMatchObject({ slug: 'edsb', name: 'Baden', sector, model: 'mix' });
    expect(parseSpots(JSON.stringify(changed))).toEqual(changed);
  });

  it('leaves out what is no spot', () => {
    const [spot] = withSpot([], lake);
    expect(parseSpots(null)).toEqual([]);
    expect(parseSpots('{')).toEqual([]);
    expect(parseSpots('{"id":1}')).toEqual([]);
    expect(parseSpots(JSON.stringify([null, { id: 3 }, { ...spot, sector: 'west' }, spot]))).toEqual([spot]);
  });

  it('keeps a name the server takes, 60 characters at most', () => {
    const [long] = withSpot([], { ...lake, name: `  See ${'x'.repeat(80)}` });
    expect([...long.name]).toHaveLength(60);
  });
});

describe('moving to an account', () => {
  const local = withSpot(withSpot([], lake), airpark);
  /** A browser's store and a server that takes what `takes` says */
  const setUp = (account: Favorite[], takes: (f: FavoriteInput) => Promise<unknown>) => {
    const store = new Map([['spots', storedText(local)]]);
    const asked: FavoriteInput[] = [];
    const read = () => store.get('spots') ?? null;
    const write = (text: string | null) => void store.set('spots', text);
    const add = (f: FavoriteInput) => {
      asked.push(f);
      return takes(f);
    };
    const names = () => parseSpots(read()).map((f) => f.name);
    return { asked, names, read, write, move: () => moveSpots({ account: async () => account, add, read, write }) };
  };

  it('sends only the places it does not have, in their order, and empties the browser', async () => {
    const all = setUp([], async () => {});
    await all.move();
    expect(all.asked.map((f) => f.name)).toEqual(['See', 'Airpark']);
    expect(all.asked[0]).toEqual({ ...lake, lat: -33.87, lon: 8.08 });
    expect(all.read()).toBeNull();
    const some = setUp([{ ...airpark, id: 77, name: 'Mein Platz' }], async () => {});
    await some.move();
    expect(some.asked.map((f) => f.name)).toEqual(['See']);
    expect(some.read()).toBeNull();
  });

  it('keeps a spot in the browser until the server has it', async () => {
    const stalled = setUp([], () => new Promise(() => {}));
    void stalled.move();
    await new Promise((r) => setTimeout(r));
    expect(stalled.asked).toHaveLength(1);
    expect(stalled.names()).toEqual(['See', 'Airpark']);
  });

  it('keeps what the server refuses, and what was saved meanwhile', async () => {
    const at = setUp([], async (f) => {
      if (f.slug === null)
        at.write(storedText(withSpot(parseSpots(at.read()), { ...airpark, slug: 'lgrp', name: 'Rhodos' })));
      else throw new Error('100 spots');
    });
    await at.move();
    expect(at.names()).toEqual(['Airpark', 'Rhodos']);
  });
});
