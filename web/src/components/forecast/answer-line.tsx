import type { Forecast } from '@/bindings/Forecast';
import type { WindUnit } from '@/bindings/WindUnit';
import { spreadAt } from '@/lib/agreement';
import { bestWindow, strongest } from '@/lib/answer';
import type { Cell, Day } from '@/lib/forecast';
import { clock, compass, dayWord } from '@/lib/format';
import { formatWind, UNIT_LABEL } from '@/lib/units';
import { m } from '@/paraglide/messages';
import { WindArrow } from '@/ui/wind-arrow';
import { windBand } from '@/ui/wind-scale';

/** The page's first sentence: when it blows here in the next three days, how much and from where,
 * and whether the models agree on it. For a saved spot the hours that work there count. */
export function AnswerLine({
  fc,
  days,
  works,
  unit,
  now,
}: {
  fc: Forecast;
  days: Day[];
  works: (c: Cell) => boolean;
  unit: WindUnit;
  /** Unix seconds */
  now: number;
}) {
  const tz = fc.timezone ?? 'UTC';
  const best = bestWindow(days, works);
  const top = best?.peak ?? strongest(days);
  if (!top || top.wind === null) return null;
  const wind = `${formatWind(top.wind, unit)} ${UNIT_LABEL[unit]}`;
  const from = top.dir === null ? null : m.spot_from({ dir: compass(top.dir) });
  const level = best && spreadAt(fc, top.time)?.level;
  const agree = level && { high: m.answer_agree, medium: m.answer_agreeSome, low: m.answer_agreeNot }[level]();
  const band = windBand(top.wind);
  return (
    <section aria-label={m.answer_label()} className="flex items-center gap-3.5 rounded-xl border bg-card px-4 py-3.5">
      <span
        aria-hidden="true"
        className="grid size-11 shrink-0 place-items-center rounded-lg"
        style={{ background: band.bg, color: band.fg }}
      >
        {top.dir !== null && <WindArrow deg={top.dir} className="size-6" />}
      </span>
      <p className="m-0 flex flex-col gap-0.5">
        <strong className="font-semibold text-base leading-snug sm:text-lg">
          {best
            ? m.answer_window({ day: dayWord(best.from, now, tz), from: clock(best.from, tz), to: clock(best.to, tz) })
            : m.answer_none()}
        </strong>
        <span className="text-muted-foreground text-sm">
          {best
            ? [
                [m.answer_upTo({ wind }), from].filter(Boolean).join(' '),
                best.gust !== null && m.spot_gusts({ gust: formatWind(best.gust, unit) }),
                agree,
              ]
                .filter(Boolean)
                .join(' · ')
            : m.answer_strongest({ wind, day: dayWord(top.time, now, tz), time: clock(top.time, tz) })}
        </span>
      </p>
    </section>
  );
}
