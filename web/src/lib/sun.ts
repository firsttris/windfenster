const rad = (deg: number) => (deg * Math.PI) / 180;

/** Whether the sun is above the horizon (refraction included) at a place and time (Unix seconds):
 * the formula the alarms use, `sun_up` in `crates/wf-core/src/alarm/window.rs`, after the
 * low-precision solar position of the Astronomical Almanac (good to about 0.01°). */
export function sunUp(lat: number, lon: number, at: number): boolean {
  // Days since J2000.0 (2000-01-01 12:00 UTC)
  const d = (at - 946_728_000) / 86_400;
  const g = rad(357.529 + 0.985_600_28 * d);
  const q = 280.459 + 0.985_647_36 * d;
  const l = rad(q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
  const e = rad(23.439 - 0.000_000_36 * d);
  const declination = Math.asin(Math.sin(e) * Math.sin(l));
  const ascension = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const siderealTime = rad((280.460_618_37 + 360.985_647_366_29 * d) % 360);
  const hourAngle = siderealTime + rad(lon) - ascension;
  const elevation = Math.asin(
    Math.sin(rad(lat)) * Math.sin(declination) + Math.cos(rad(lat)) * Math.cos(declination) * Math.cos(hourAngle),
  );
  return elevation > rad(-0.833);
}
