import { describe, expect, it } from 'vitest';
import { bestWindow, strongest } from './answer';
import type { Cell, Day } from './forecast';

const H = 3600;

/** A day of hours from 10 on, `d` days from the first, with these winds */
const day = (d: number, winds: (number | null)[], stage: Day['stage'] = 'hourly'): Day => {
  const step = stage === 'hourly' ? 1 : 3;
  return {
    date: `2026-06-2${d}`,
    stage,
    source: 'x',
    cells: winds.map(
      (wind, i): Cell => ({
        time: (d * 24 + 10 + i * step) * H,
        hour: 10 + i * step,
        wind,
        gust: wind === null ? null : wind + 6,
        dir: 240,
        temp: null,
        rain: null,
        cloud: null,
        past: false,
        night: false,
      }),
    ),
  };
};
const works = (c: Cell) => (c.wind ?? 0) >= 12;

describe('the answer above the page', () => {
  it('names the window with the strongest hour of the next three days', () => {
    const days = [
      day(0, [13, 13, 5, 14]),
      day(1, [11, 15, 19, 17, 8]),
      day(2, [16, 16], 'threeHourly'),
      day(3, [30, 30]),
    ];
    const best = bestWindow(days, works);
    expect([best?.from, best?.to]).toEqual([(24 + 11) * H, (24 + 14) * H]);
    expect([best?.peak.wind, best?.gust]).toEqual([19, 25]);
    // A column every three hours stands for three
    expect(bestWindow([days[2]], works)?.to).toBe((48 + 16) * H);
  });

  it('names no gust below the mean wind', () => {
    const d = day(0, [18, 17]);
    const cells = d.cells.map((c) => ({ ...c, gust: 15 }));
    expect(bestWindow([{ ...d, cells }], works)?.gust).toBe(18);
  });

  it('leaves out what is over, and says how much there is when nothing works', () => {
    const today = day(0, [20, 13, 13]);
    today.cells[0].past = true;
    expect(bestWindow([today], works)?.peak.wind).toBe(13);
    const calm = [day(0, [5, 7, null]), day(1, [9, 4])];
    expect(bestWindow(calm, works)).toBeNull();
    expect(strongest(calm)?.wind).toBe(9);
    expect(strongest([day(0, [null])])).toBeNull();
  });
});
