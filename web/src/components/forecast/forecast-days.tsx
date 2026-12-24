import type { Forecast } from '@/bindings/Forecast';
import type { GearItem } from '@/bindings/GearItem';
import type { Taf } from '@/bindings/Taf';
import type { WindUnit } from '@/bindings/WindUnit';
import type { DayGlance } from '@/lib/day-glance';
import type { Day } from '@/lib/forecast';
import { DayCard } from './day-card';
import type { OpenDays } from './day-toggle';

interface Props {
  fc: Forecast;
  days: Day[];
  unit: WindUnit;
  /** Unix seconds */
  now: number;
  taf?: Taf | null;
  gear?: readonly GearItem[];
  glances: DayGlance[];
  /** Which days show their hours on a phone */
  shown: OpenDays;
}

/** The ten days, each a card: two side by side on wide screens, one under the other on phones. */
export function ForecastDays({ fc, days, unit, now, taf, gear, glances, shown }: Props) {
  return (
    <div className="grid min-w-0 gap-3 lg:grid-cols-2">
      {days.map((d) => (
        <DayCard
          key={d.date}
          fc={fc}
          day={d}
          unit={unit}
          now={now}
          taf={taf}
          gear={gear}
          glance={glances.find((g) => g.date === d.date)}
          open={shown.isOpen(d.date)}
          onToggle={() => shown.toggle(d.date)}
        />
      ))}
    </div>
  );
}
