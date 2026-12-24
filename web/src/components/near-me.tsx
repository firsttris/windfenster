/** "Near me" on the start page: the stations around the viewer with the wind they measure now, and
 * the forecast for the place itself. Asks for the position on a click only and works the distances
 * out here, so the position stays on the device until the forecast link is followed. */
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { LocateFixed } from 'lucide-react';
import { useState } from 'react';
import type { StationWind } from '@/bindings/StationWind';
import type { WindUnit } from '@/bindings/WindUnit';
import { mapStationsQuery } from '@/lib/api';
import { ago, compass, km } from '@/lib/format';
import { stationsAround } from '@/lib/near';
import { useUnit } from '@/lib/prefs';
import { formatWind, UNIT_LABEL } from '@/lib/units';
import { useNow } from '@/lib/use-now';
import { m } from '@/paraglide/messages';
import { Button } from '@/ui/button';
import { WindArrow } from '@/ui/wind-arrow';
import { windBand } from '@/ui/wind-scale';

type State = 'idle' | 'asking' | 'denied' | { lat: number; lon: number };

export function NearMe() {
  const [state, setState] = useState<State>('idle');
  if (!('geolocation' in navigator)) return null;
  const ask = () => {
    setState('asking');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setState({ lat: coords.latitude, lon: coords.longitude }),
      () => setState('denied'),
      { timeout: 15_000, maximumAge: 10 * 60_000 },
    );
  };
  return (
    <div className="flex flex-col gap-4">
      <Button variant="outline" className="self-start" disabled={state === 'asking'} onClick={ask}>
        <LocateFixed aria-hidden="true" />
        {state === 'asking' ? m.near_asking() : m.near_button()}
      </Button>
      {state === 'denied' && (
        <p role="alert" className="m-0 text-muted-foreground text-sm">
          {m.near_denied()}
        </p>
      )}
      {typeof state === 'object' && <Around at={state} />}
    </div>
  );
}

function Around({ at }: { at: { lat: number; lon: number } }) {
  const pins = useQuery(mapStationsQuery);
  const [unit] = useUnit();
  const now = useNow();
  const near = stationsAround(pins.data ?? [], at);
  // The point page's grid; no more of the position goes into the address
  const point = { lat: Number(at.lat.toFixed(2)), lon: Number(at.lon.toFixed(2)) };
  return (
    <section aria-labelledby="near-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="near-title" className="m-0 font-medium text-[13px] text-muted-foreground">
          {m.near_title()}
        </h2>
        <Link
          to="/point"
          search={{ ...point, name: m.near_here() }}
          className="text-foreground text-sm underline underline-offset-2"
        >
          {m.near_forecast()}
        </Link>
      </div>
      {pins.isError && <p className="m-0 text-muted-foreground text-sm">{m.error_unreachable()}</p>}
      {pins.data && near.length === 0 && <p className="m-0 text-muted-foreground text-sm">{m.near_none()}</p>}
      <ul className="m-0 grid list-none gap-3 p-0 [grid-template-columns:repeat(auto-fill,minmax(280px,1fr))]">
        {near.map((x) => (
          <li key={x.station.slug}>
            <Station station={x.station} distance={x.km} unit={unit} now={now} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Station(p: { station: StationWind; distance: number; unit: WindUnit; now: number }) {
  const { name, slug, wind, gust, dir, at } = p.station;
  const band = windBand(wind ?? 0);
  return (
    <Link
      to="/station/$slug"
      params={{ slug }}
      className="flex h-full items-center gap-3 rounded-xl border bg-card p-3.5 text-foreground no-underline transition-colors hover:border-border-strong"
    >
      <span
        className="grid min-w-11 place-items-center rounded-lg px-1.5 py-2 font-mono font-semibold text-lg leading-none"
        style={{ background: band.bg, color: band.fg }}
      >
        {formatWind(wind ?? 0, p.unit)}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate font-semibold text-sm">{name}</span>
        <span className="flex flex-wrap items-center gap-x-1 text-muted-foreground text-xs">
          {dir !== null && (
            <>
              <WindArrow deg={dir} className="size-3.5" />
              {compass(dir)} ·
            </>
          )}
          {UNIT_LABEL[p.unit]}
          {gust !== null && ` · ${m.spot_gusts({ gust: formatWind(gust, p.unit) })}`} · {km(p.distance)}
          {at !== null && ` · ${ago(at, p.now)}`}
        </span>
      </span>
    </Link>
  );
}
