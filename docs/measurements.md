---
description: Measured wind from airports and DWD stations, airport forecasts (TAF), water levels on German rivers, history and ten-year wind statistics.
---

# Measurements, TAF and gauges

Next to the forecast you see the wind **measured** at every airport that sends METAR reports and at
every DWD wind station, plus the airport forecast (TAF) and water levels on German rivers.

## METAR and DWD stations

The live tile shows the newest report, and for airports the raw METAR translated group by group.

- **Airports (METAR):** fetched from aviationweather.gov every ten minutes.
- **DWD stations:** 10-minute values, every 30 minutes for tracked stations (`WF_TRACKED_STATIONS`, or
  the [admin page](admin.md)) and those opened in the last seven days.
- A station with stale values is also fetched when someone opens it.

### How long measurements are kept

Measurements and TAFs are kept for **13 months** (to verify the models) at tracked stations, those
opened in the last 30 days and anyone's favourites; elsewhere 11 days. Raw report text: 2 days.

## TAF

A TAF is a meteorologist's airport forecast for 24 to 30 hours. It is fetched every 30 minutes (tracked
and recently opened stations) and turned into an **hourly series**:

| Group | Becomes |
|---|---|
| base, `FM` (from) | the prevailing wind from then on |
| `BECMG` (becoming) | the new wind from the middle of the change; the span of both during it |
| `TEMPO` (at times), `PROB30/40` | a span beside the prevailing wind, e.g. `12–18` |

Day cards show it in the TAF row, with notes on showers, gusts or low clouds. It is also
[verified like a model](forecasts.md#verification-and-ranking).

## The history chart

Mean wind, gusts and direction for the last 24 hours and the ten days before, with the value under
the pointer. Missing past days are filled in from the source: about eight days for METAR, about a year
and a half for DWD.

## Wind statistics

A station page shows the last ten whole years, per month:

- a **wind rose** (16 directions, the wind scale's bands);
- the share of **windy days**: at least two daylight hours (9 to 19 by the sun) of 12 kn or more mean
  wind.

The first visit has to wait while they are worked out in the background. They are renewed once another
year has ended.

<details>
<summary>For developers</summary>

Sources: hourly values from the
[Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/request/download.phtml)'s METAR archive
(airports) and the DWD's climate archive. `GET /api/stations/{slug}/stats` answers `pending` until
ready.

</details>

## Water gauges (PEGELONLINE)

A station or point within 15 km of a [PEGELONLINE](https://www.pegelonline.wsv.de/) gauge shows water
level, flow, water temperature, flood state and the last seven days.

The map shows all gauges from zoom 8.5: blue normal, amber low, red high, grey without a fresh reading.

On the Rhine the **current** is only an estimate, from the flow and a blanket cross-section
(300 m × 6 m, surface speed 1.3 times the mean).
