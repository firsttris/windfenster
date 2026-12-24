import { describe, expect, it } from 'vitest';
import type { FavoriteInput } from '@/bindings/FavoriteInput';
import { changedSpot, missingIn, parseSpots, withSpot } from './spots';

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

  it('gives an account only the places it does not have', () => {
    const local = withSpot(withSpot([], lake), airpark);
    const account = [{ ...airpark, id: 77, name: 'Mein Platz' }];
    expect(missingIn(account, local)).toEqual([{ ...lake, lat: -33.87, lon: 8.08 }]);
  });
});
