import { describe, expect, it } from 'vitest';
import { sunUp } from './sun';

/** 2026-06-21 00:00 UTC, as in the server's test of the same formula */
const JUNE = 1_782_000_000;
const H = 3600;

describe('the sun', () => {
  it('is up by day, as the server has it', () => {
    expect(sunUp(48.78, 8.08, JUNE + 10 * H)).toBe(true);
    expect(sunUp(48.78, 8.08, JUNE + H)).toBe(false);
    // Sunrise there is about 3:20 UTC
    expect(sunUp(48.78, 8.08, JUNE + 3 * H)).toBe(false);
    expect(sunUp(48.78, 8.08, JUNE + 4 * H)).toBe(true);
    // Rhodes in December
    expect(sunUp(36.4, 28.1, JUNE + 183 * 86_400 + 10 * H)).toBe(true);
  });

  it('sets early in winter and follows the longitude', () => {
    const december = JUNE + 183 * 86_400;
    // Baden-Baden: sunset about 15:33 UTC
    expect(sunUp(48.78, 8.08, december + 15 * H)).toBe(true);
    expect(sunUp(48.78, 8.08, december + 16 * H)).toBe(false);
    // Sydney at 0 UTC: morning in summer
    expect(sunUp(-33.87, 151.2, december)).toBe(true);
    // North Cape: polar night
    expect(sunUp(71.17, 25.78, december + 11 * H)).toBe(false);
  });
});
