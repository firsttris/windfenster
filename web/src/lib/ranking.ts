/**
 * The ranking "who hits here?" on the model chips: each chip's place and mean error, and the
 * chips of a group in the order of the ranking.
 */
import type { Model } from '@/bindings/Model';
import type { ModelScore } from '@/bindings/ModelScore';
import type { Ranking } from '@/bindings/Ranking';

/** Days of data from which a score counts (wf_core::verification::MIN_DAYS) */
export const MIN_DAYS = 14;

export interface ChipRank {
  /** Place in the ranking card, the TAF counted too, so both show the same number */
  rank: number;
  /** Mean absolute error of the first day ahead, kn */
  mae: number;
  /** Verified over 14 days or more: only then does the place order the chips */
  settled: boolean;
}

/** Place and error per model id, from the ranking's list (lowest error first). */
export function chipRanks(ranking: Ranking | null | undefined): Map<string, ChipRank> {
  return new Map(
    (ranking?.scores ?? []).map((s, i) => [s.model, { rank: i + 1, mae: s.mae, settled: s.days >= MIN_DAYS }]),
  );
}

/** "Good wind" in the hits and false alarms, kn (wf_core::verification::WINDOW_KN) */
export const WINDY_KN = 14;
/** Fewer windy hours than this say nothing about hits */
const MIN_WINDY_HOURS = 10;
/** A mean error in one direction from here on is worth a word, kn */
const LEANS_KN = 1;

export interface Traits {
  /** How much too strong (above 0) or too weak the model is on average, kn; null when it is about right */
  leans: number | null;
  /** Of the hours that had good wind, how many it had forecast, percent; null with too few of them */
  caught: number | null;
  /** Of the hours it had forecast good wind for, how many had none, percent */
  falseAlarms: number | null;
}

/** What a score says beyond the mean error: which way the model errs and whether windy hours are
 * hit. Nothing before 14 days, as the order counts from then on, too. */
export function traits(s: ModelScore): Traits {
  if (s.days < MIN_DAYS) return { leans: null, caught: null, falseAlarms: null };
  const share = (part: number, of: number) => (of >= MIN_WINDY_HOURS ? Math.round((part / of) * 100) : null);
  return {
    leans: Math.abs(s.bias) >= LEANS_KN ? s.bias : null,
    caught: share(s.hits, s.hits + s.misses),
    falseAlarms: share(s.falseAlarms, s.hits + s.falseAlarms),
  };
}

/** The models with a settled place first, by place; the rest after them in the order given. */
export function byRank(models: readonly Model[], ranks: ReadonlyMap<string, ChipRank>): Model[] {
  const place = (m: Model) => {
    const r = ranks.get(m.id);
    return r?.settled ? r.rank : Number.POSITIVE_INFINITY;
  };
  // Array.prototype.sort is stable: equal places keep the order given
  return [...models].sort((a, b) => place(a) - place(b));
}
