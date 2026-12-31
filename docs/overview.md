---
description: Find your way through the Windfenster docs, from the station pages and the wind map to running your own server and working on the code.
---

# Overview

**Windfenster shows for every wind station what it measures now, what the weather models predict for
ten days and which model was closest there.** It runs as one Docker container on your own server.
New here? Start with the [User guide](user-guide.md) or [install it](installation.md).

![Windfenster's wind map: a low west of Ireland drawn as a colour field with moving particles over Europe, the model chips ICON-D2, ICON global and ECMWF IFS, and a spot card for Karlsruhe Baden-Baden Airport with its coming hours](screenshot.png)

## What it does

<div class="grid cards" markdown>

- **[Forecast per station](user-guide.md#station-and-point-pages)**:
  ten days at a glance, then each day hour by hour.
- **[Which model hits here?](forecasts.md#verification-and-ranking)**:
  every model is checked against the station's measurements.
- **[Wind map](wind-map.md)**:
  ICON-D2, ICON global and ECMWF as one animated map, five days ahead.
- **[Measured and TAF](measurements.md)**:
  live wind and the airport forecast in plain words.
- **[Water levels](measurements.md#water-gauges-pegelonline)**:
  German river gauges, with the estimated current on the Rhine.
- **[Spots and alarms](accounts.md)**:
  your spot's wind directions and your gear; push or e-mail when it works.

</div>

## Where to start

<div class="grid cards" markdown>

- **[User guide](user-guide.md)**: find your way around the app.
- **[FAQ](faq.md)**: short answers to common questions.
- **[Installation](installation.md)**: run your own instance.
- **[Configuration](configuration.md)**: every setting.
- **[The admin page](admin.md)**: tasks, limits, accounts and backup.
- **[Data sources](data-sources.md)**: where the data comes from and its licences.

</div>

To understand how it works, or to change it:

<div class="grid cards" markdown>

- **[Architecture](architecture.md)**: how the pieces fit.
- **[Forecasts and models](forecasts.md)**: models, mix and ranking.
- **[Measurements, TAF and gauges](measurements.md)**: what is measured and how.
- **[The wind map](wind-map.md)**: from GRIB2 to particles.
- **[The basemap and relief](basemap.md)**: how the server cuts its own map.
- **[Accounts, spots and alarms](accounts.md)**: sign-in and alarm rules.
- **[API](api.md)**: the JSON API the app uses.
- **[Development](development.md)**: build, test and release.

</div>

## In one paragraph

A Rust server ([axum](https://github.com/tokio-rs/axum), SQLite) fetches forecasts from
[Open-Meteo](https://open-meteo.com/), measurements from aviationweather.gov and the
[DWD](https://opendata.dwd.de/), water levels from PEGELONLINE and model fields from DWD and ECMWF.
A React app in the same binary shows them, the map with WebGL2 on [MapLibre](https://maplibre.org/).
No map service, no API key, no tracking.
