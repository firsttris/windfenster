/** The page's first answer, "when does it blow here?": the best window of the next three days in
 * the days as they stand below, or that there is none. */
import { type Cell, type Day, STAGE_STEP } from './forecast';

/** How many days the answer looks at: today and the two after it */
export const ANSWER_DAYS = 3;

export interface Best {
  /** Unix seconds: the first hour's start, the last one's end */
  from: number;
  to: number;
  /** The strongest hour */
  peak: Cell;
  /** The strongest gust in it, kn */
  gust: number | null;
}

/** The hours in a row that work, today's past ones left out, per day; the one with the strongest
 * hour. Null when none works. */
export function bestWindow(days: readonly Day[], works: (c: Cell) => boolean): Best | null {
  const windows = days.slice(0, ANSWER_DAYS).flatMap((day) => {
    const fits = (c: Cell | undefined) => !!c && !c.past && works(c);
    const starts = day.cells.flatMap((c, i) => (fits(c) && !fits(day.cells[i - 1]) ? i : []));
    const runs = starts.map((from) => {
      const end = day.cells.findIndex((c, i) => i > from && !fits(c));
      return day.cells.slice(from, end < 0 ? undefined : end);
    });
    return runs.map((run) => windowOf(run, STAGE_STEP[day.stage] * 3600));
  });
  return windows.reduce<Best | null>((a, b) => (a && (a.peak.wind ?? 0) >= (b.peak.wind ?? 0) ? a : b), null);
}

function windowOf(run: Cell[], step: number): Best {
  const gusts = run.flatMap((c) => (c.gust === null ? [] : Math.max(c.gust, c.wind ?? 0)));
  return {
    from: run[0].time,
    to: run[run.length - 1].time + step,
    peak: run.reduce((a, b) => ((b.wind ?? 0) > (a.wind ?? 0) ? b : a)),
    gust: gusts.length ? Math.max(...gusts) : null,
  };
}

/** The strongest hour by daylight still to come in the same days, for when none works. */
export function strongest(days: readonly Day[]): Cell | null {
  return days
    .slice(0, ANSWER_DAYS)
    .flatMap((d) => d.cells.filter((c) => c.wind !== null && !c.past && !c.night))
    .reduce<Cell | null>((a, b) => (a && (a.wind ?? 0) >= (b.wind ?? 0) ? a : b), null);
}
