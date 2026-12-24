/**
 * Spots kept in this browser, for a viewer without an account: the text they are stored as, and
 * adding, changing and removing one. With an account they are the server's (use-spots.ts).
 */
import type { Favorite } from '@/bindings/Favorite';
import type { FavoriteInput } from '@/bindings/FavoriteInput';
import type { Sector } from '@/bindings/Sector';
import { findFavorite } from './favorites';

/** What the settings of a spot change; where it is stays */
export type SpotChange = Pick<FavoriteInput, 'name' | 'sector' | 'model'>;

const isSector = (s: unknown): s is Sector =>
  typeof s === 'object' && s !== null && 'from' in s && 'to' in s && [s.from, s.to].every((x) => typeof x === 'number');

const isSpot = (f: Partial<Favorite> | null): f is Favorite =>
  typeof f === 'object' &&
  f !== null &&
  [f.id, f.lat, f.lon].every(Number.isFinite) &&
  typeof f.name === 'string' &&
  (f.slug === null || typeof f.slug === 'string') &&
  (f.model === null || typeof f.model === 'string') &&
  (f.sector === null || isSector(f.sector));

/** The spots in the stored text; what is no spot is left out. */
export function parseSpots(text: string | null): Favorite[] {
  try {
    const v: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(v) ? v.filter(isSpot) : [];
  } catch {
    return [];
  }
}

/** A name as the server takes it: 60 characters at most, spaces in a row as one */
const cleanName = (name: string) => [...name.trim().replace(/\s+/g, ' ')].slice(0, 60).join('').trim();

export const storedText = (spots: readonly Favorite[]): string | null => (spots.length ? JSON.stringify(spots) : null);

const place = (f: Pick<Favorite, 'slug' | 'lat' | 'lon'>) =>
  f.slug === null ? { lat: f.lat, lon: f.lon } : { slug: f.slug };

/** With one more, on the grid the server keeps points on; the same place is not added twice. */
export function withSpot(spots: readonly Favorite[], input: FavoriteInput): Favorite[] {
  if (findFavorite(spots, place(input))) return [...spots];
  const grid = (x: number) => (Math.sign(x) * Math.round(Math.abs(x) * 100)) / 100;
  const at = input.slug === null ? { lat: grid(input.lat), lon: grid(input.lon) } : {};
  return [...spots, { ...input, ...at, name: cleanName(input.name), id: Math.max(0, ...spots.map((f) => f.id)) + 1 }];
}

export const changedSpot = (spots: readonly Favorite[], id: number, change: SpotChange): Favorite[] =>
  spots.map((f) => (f.id === id ? { ...f, ...change, name: cleanName(change.name) } : f));

/** What moving the spots of this browser to an account needs */
export interface Move {
  /** The account's spots as the server has them now */
  account: () => Promise<Favorite[]>;
  add: (input: FavoriteInput) => Promise<unknown>;
  read: () => string | null;
  write: (text: string | null) => void;
}

/** Moves the spots of this browser to the account, one after the other, so that they keep their
 * order. Each leaves the browser only once the server has it: a tab closed on the way loses
 * nothing, and what the server refuses stays for the next visit. */
export async function moveSpots({ account, add, read, write }: Move): Promise<void> {
  const there = await account();
  // From what is stored by then: another tab may have added one
  const leave = (f: Favorite) => write(storedText(parseSpots(read()).filter((x) => !findFavorite([f], place(x)))));
  for (const f of parseSpots(read())) {
    const { id: _, ...input } = { ...f, name: cleanName(f.name) };
    const taken =
      findFavorite(there, place(f)) !== undefined ||
      (await add(input).then(
        () => true,
        () => false,
      ));
    if (taken) leave(f);
  }
}
