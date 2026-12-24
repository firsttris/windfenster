/** An alarm's starting point and how this browser shows things, sent along so the server writes
 * its messages the same way. */
import type { AlarmSettings } from '@/bindings/AlarmSettings';
import type { ClientPrefs } from '@/bindings/ClientPrefs';
import type { GearItem } from '@/bindings/GearItem';
import type { WindUnit } from '@/bindings/WindUnit';
import { getLocale } from '@/paraglide/runtime';
import { PER_KN } from './units';

/** Without gear, the least wind most boards and kites want */
const DEFAULT_KN = 12;

/** A new alarm: from the low end of the smallest-wind piece of gear, if there is any. */
export function newAlarm(gear: readonly GearItem[], station: boolean): AlarmSettings {
  const low = gear.length > 0 ? Math.min(...gear.map((g) => g.minKn)) : DEFAULT_KN;
  return {
    minKn: low,
    maxGustKn: null,
    gear: gear.length > 0,
    forecast: true,
    aheadDays: 1,
    live: station,
    push: true,
    email: false,
  };
}

/** A limit as its field shows it, in the viewer's unit; nothing when there is none */
export const limitText = (kn: number | null, unit: WindUnit): string =>
  kn === null ? '' : String(Math.round(kn * PER_KN[unit] * 10) / 10).replace('.', getLocale() === 'en' ? '.' : ',');

/** The knots a field means: those it was opened with while its text is the same (the text is
 * rounded, saving must not move the limit), null when empty, NaN for what is no number. */
export function limitKn(typed: string, unit: WindUnit, before: number | null): number | null {
  const text = typed.trim();
  if (text === limitText(before, unit)) return before;
  return text === '' ? null : Number(text.replace(',', '.')) / PER_KN[unit];
}

export function clientPrefs(unit: WindUnit): ClientPrefs {
  return {
    locale: getLocale() === 'en' ? 'en' : 'de',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin',
    unit,
  };
}
