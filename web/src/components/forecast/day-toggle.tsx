import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import type { WindUnit } from '@/bindings/WindUnit';
import type { DayGlance } from '@/lib/day-glance';
import { compass } from '@/lib/format';
import { formatWind, UNIT_LABEL } from '@/lib/units';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages';
import { WindArrow } from '@/ui/wind-arrow';
import { windBand } from '@/ui/wind-scale';

/** How many days stand open on a phone: today and tomorrow */
const OPEN = 2;

export interface OpenDays {
  isOpen: (date: string) => boolean;
  toggle: (date: string) => void;
  open: (date: string) => void;
}

/** Which days show their hours on a phone: the first two, and those opened. */
export function useOpenDays(dates: readonly string[]): OpenDays {
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const isOpen = (date: string) => chosen[date] ?? dates.indexOf(date) < OPEN;
  const set = (date: string, on: boolean) => setChosen((c) => ({ ...c, [date]: on }));
  return { isOpen, toggle: (date) => set(date, !isOpen(date)), open: (date) => set(date, true) };
}

/** On phones, a day's strongest wind and main direction in one line; a tap shows or hides its hours. */
export function DayToggle({
  glance: g,
  unit,
  open,
  controls,
  onToggle,
}: {
  glance?: DayGlance;
  unit: WindUnit;
  open: boolean;
  /** The id of the hours */
  controls: string;
  onToggle: () => void;
}) {
  const band = g?.max == null ? null : windBand(g.max);
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      className="flex min-h-10 w-full cursor-pointer items-center gap-2 border-0 bg-transparent px-4 text-left text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring/60 sm:hidden"
    >
      {g && g.max !== null && band && (
        <span
          className="rounded-[5px] px-1.5 py-0.5 font-mono font-semibold text-xs"
          style={{ background: band.bg, color: band.fg }}
        >
          {m.glance_max({ wind: formatWind(g.max, unit), unit: UNIT_LABEL[unit] })}
        </span>
      )}
      {g && g.main !== null && (
        <span className="flex items-center gap-0.5">
          <WindArrow deg={g.main} className="size-4" />
          <span className="font-mono text-muted-foreground text-xs">{compass(g.main)}</span>
        </span>
      )}
      <span className="ml-auto text-muted-foreground">{open ? m.rows_hide() : m.rows_show()}</span>
      <ChevronDown aria-hidden="true" className={cn('size-4 text-muted-foreground', open && 'rotate-180')} />
    </button>
  );
}
