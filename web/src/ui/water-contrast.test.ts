import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { WIND_SCALE } from './wind-scale';

const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

/** Relative luminance (WCAG 2) */
function luminance(colour: readonly number[]): number {
  const [r = 0, g = 0, b = 0] = colour.map((v) =>
    v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

it('reads rain at 4.5:1 on the wind colour of a phone row (light theme)', () => {
  const water = /--water: (#\w{6})/.exec(readFileSync('src/styles.css', 'utf8'))?.[1] ?? '';
  // day-rows.tsx: the bar is full from 30 kn, its gradient falls from 60 % at three quarters to
  // 22 % at the end, all of it at 45 %; "12 mm" starts at 316 of a 358 px row (390 px phone)
  const alpha = (0.6 - ((316 / 358 - 0.75) / 0.25) * (0.6 - 0.22)) * 0.45;
  const hard = WIND_SCALE.filter((b) => {
    const ground = rgb(b.bg).map((v) => v * alpha + 255 * (1 - alpha));
    return (luminance(ground) + 0.05) / (luminance(rgb(water)) + 0.05) < 4.5;
  });
  expect(hard).toEqual([]);
});
