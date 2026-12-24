/** The stations around a position, for "near me" on the start page. Worked out in the browser:
 * the viewer's position goes nowhere. */
import type { StationWind } from '@/bindings/StationWind';

const RAD = Math.PI / 180;
const EARTH_KM = 6371;

/** Great-circle distance in km (haversine) */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const h =
    Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The nearest stations that measure now, nearest first, none farther than `within` km */
export function stationsAround(
  stations: readonly StationWind[],
  at: { lat: number; lon: number },
  count = 6,
  within = 150,
): { station: StationWind; km: number }[] {
  return stations
    .filter((s) => s.wind !== null)
    .map((station) => ({ station, km: distanceKm(at, station) }))
    .filter((x) => x.km <= within)
    .sort((a, b) => a.km - b.km)
    .slice(0, count);
}
