import { describe, expect, it } from 'vitest';
import type { StationWind } from '@/bindings/StationWind';
import { distanceKm, stationsAround } from './near';

const at = (slug: string, lat: number, lon: number, wind: number | null = 10): StationWind => ({
  slug,
  source: 'metar',
  code: slug,
  name: slug,
  lat,
  lon,
  at: 0,
  wind,
  gust: null,
  dir: null,
});

describe('stations around a position', () => {
  it('measures along the globe, across the date line too', () => {
    // One degree of latitude is 111.2 km on a sphere of 6371 km
    expect(distanceKm({ lat: 48, lon: 8 }, { lat: 49, lon: 8 })).toBeCloseTo(111.2, 1);
    expect(distanceKm({ lat: 0, lon: 179.5 }, { lat: 0, lon: -179.5 })).toBeCloseTo(111.2, 1);
  });

  it('lists the nearest that measure, none too far', () => {
    const all = [at('far', 60, 8), at('b', 48.5, 8), at('silent', 48.01, 8, null), at('a', 48.1, 8), at('c', 49, 8)];
    const here = { lat: 48, lon: 8 };
    expect(stationsAround(all, here).map((x) => x.station.slug)).toEqual(['a', 'b', 'c']);
    expect(stationsAround(all, here, 2)).toHaveLength(2);
  });
});
