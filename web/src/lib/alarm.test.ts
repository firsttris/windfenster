import { describe, expect, it } from 'vitest';
import { limitKn, limitText, newAlarm } from './alarm';
import { keyBytes, targetOf } from './push';

describe('a new alarm', () => {
  it('starts where the gear starts, or at 12 kn', () => {
    const wing = { kind: 'wing', size: 5, minKn: 14, maxKn: 22 } as const;
    const kite = { kind: 'kite', size: 12, minKn: 11, maxKn: 19 } as const;
    expect(newAlarm([wing, kite], true)).toEqual({
      minKn: 11,
      gear: true,
      forecast: true,
      live: true,
      push: true,
      email: false,
      maxGustKn: null,
      aheadDays: 1,
    });
    expect(newAlarm([], false)).toMatchObject({ minKn: 12, gear: false, live: false });
  });
});

describe('the limits typed', () => {
  it('stay as they were when the field was not touched, in every unit', () => {
    for (const unit of ['kn', 'ms', 'kmh'] as const) {
      expect(limitKn(limitText(24, unit), unit, 24)).toBe(24);
      expect(limitKn(limitText(null, unit), unit, null)).toBeNull();
    }
  });

  it('are read in the unit shown; what is no number is none', () => {
    expect(limitKn('28', 'kn', 24)).toBe(28);
    expect(limitKn('12,5', 'ms', 24)).toBeCloseTo(24.3, 1);
    expect(limitKn('', 'kn', 24)).toBeNull();
    expect(limitKn('25 kn', 'kn', null)).toBeNaN();
  });
});

describe('push in the browser', () => {
  it('reads the server key and keeps what the server needs', () => {
    expect([...keyBytes('AQID_-8')]).toEqual([1, 2, 3, 255, 239]);
    expect(targetOf({ endpoint: 'https://p/1', keys: { p256dh: 'k', auth: 'a' } })).toEqual({
      endpoint: 'https://p/1',
      p256dh: 'k',
      auth: 'a',
    });
    expect(targetOf({ endpoint: 'https://p/1' })).toBeNull();
  });
});
