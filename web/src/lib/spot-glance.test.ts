import { describe, expect, it } from 'vitest';
import type { OutlookHour } from '@/bindings/OutlookHour';
import { windBand } from '@/ui/wind-scale';
import { fits, glanceBand, peak } from './spot-glance';

const h = (validAt: number, wind: number, dir: number): OutlookHour => ({
  validAt,
  wind,
  gust: null,
  dir,
  model: 'ecmwf_ifs025',
});

const west = { from: 225, to: 315 };
const hours = [h(0, 8, 270), h(3600, 22, 90), h(7200, 16, 250)];

describe('a spot at a glance', () => {
  it('lets every direction work without a sector', () => {
    expect(fits(hours[1], null)).toBe(true);
    expect(fits(hours[1], west)).toBe(false);
  });

  it('fades the hours from the wrong direction', () => {
    const band = glanceBand(hours, 0, 7200, west);
    expect(band.startsWith('linear-gradient(to right, ')).toBe(true);
    // The easterly 22 kn hour is faded, the westerlies are not.
    const strong = windBand(22).bg;
    expect(band).toContain(`color-mix(in srgb, ${strong} 28%, transparent)`);
    expect(glanceBand([], 0, 1, null)).toBe('transparent');
  });

  it('finds the strongest hour that works, from now on', () => {
    // On the equator at 0° east on 21 June 2026 the sun rises about 6 UTC
    const place = { lat: 0, lon: 0 };
    const noon = 1_782_000_000 + 12 * 3600;
    const day = hours.map((x) => ({ ...x, validAt: x.validAt + noon }));
    expect(peak(day, { ...place, sector: west }, noon)?.wind).toBe(16);
    expect(peak(day, { ...place, sector: null }, noon)?.wind).toBe(22);
    expect(peak(day, { ...place, sector: west }, noon + 10_000)).toBeNull();
    // A stronger hour in the dark is none to go for
    const night = { ...h(noon + 10 * 3600, 30, 250) };
    expect(peak([...day, night], { ...place, sector: west }, noon)?.wind).toBe(16);
  });
});
