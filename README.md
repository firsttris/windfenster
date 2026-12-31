<div align="center">

<h1>Know when the wind comes.</h1>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot.png">
  <img src="docs/screenshot-light.png" alt="Windfenster wind map: a low west of Ireland as a colour field with moving wind particles over Europe, the models ICON-D2, ICON global and ECMWF IFS, and a spot card with the coming hours at Karlsruhe Baden-Baden Airport" width="900">
</picture>

**Open-source wind forecast and live wind map for kitesurfing, windsurfing and wing foiling, self-hosted.**

Measured wind, ten weather models and an animated wind map, for every wind station and any spot on earth; each
station shows which model was closest to the measurements there. An open-source alternative to Windfinder and
Windy: one Docker container, no cloud, no tracking, no API key.

[![CI](https://github.com/firsttris/windfenster/actions/workflows/ci.yml/badge.svg)](https://github.com/firsttris/windfenster/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/firsttris/windfenster?logo=github&label=release)](https://github.com/firsttris/windfenster/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)
[![Docs](https://img.shields.io/badge/docs-firsttris.github.io%2Fwindfenster-4f46e5?logo=astro&logoColor=white)](https://firsttris.github.io/windfenster/)
[![Docker pulls](https://img.shields.io/docker/pulls/tristanteu/windfenster?logo=docker&logoColor=white)](https://hub.docker.com/r/tristanteu/windfenster)
[![Image Size](https://img.shields.io/docker/image-size/tristanteu/windfenster/latest?logo=docker&logoColor=white&label=image)](https://hub.docker.com/r/tristanteu/windfenster)
[![Platforms](https://img.shields.io/badge/platform-amd64%20%7C%20arm64-lightgrey)](https://hub.docker.com/r/tristanteu/windfenster/tags)

[Why?](#why-windfenster) •
[Features](#features) •
[Quick start](#quick-start) •
[FAQ](#faq) •
[Documentation](https://firsttris.github.io/windfenster/) •
[Development](#development)

🖼️ **[Tour in pictures](https://firsttris.github.io/windfenster/)**: station page, ten-day forecast, model ranking and wind map, without installing anything

🤖 **Let an agent set it up**: give Claude Code or another coding agent this repository and SSH access to your server, see [Quick start](#quick-start)

<sub>Deutsch: Windfenster ist eine selbst gehostete Open-Source-Windvorhersage mit Live-Windkarte für Kitesurfen, Windsurfen und Wingfoilen: gemessener Wind, zehn Wettermodelle und für jede Station das Modell, das dort am besten traf. Die App gibt es auf Deutsch und Englisch, die [Dokumentation](https://firsttris.github.io/windfenster/) auf Englisch, Startseite und Übersicht auch auf Deutsch.</sub>

</div>

> [!NOTE]
> **Free for private use:** Windfenster gets its forecasts from Open-Meteo, whose free API is
> non-commercial and allows about 10,000 calls a day. A commercial instance needs an Open-Meteo
> subscription (`OPEN_METEO_API_KEY`) or its own Open-Meteo, see
> [Open-Meteo: free or with a key](https://firsttris.github.io/windfenster/configuration.html#open-meteo-free-or-with-a-key).

## Why Windfenster?

**Three apps before every session are two too many.** 🪁 🌊

Kiters and windsurfers check one app for the forecast, one for the live wind at the spot and one for
the map. None of them says which weather model is actually right at *your* spot, and none runs on
your own server. Windfenster puts all three in one place.

**For whom?** Kitesurfers, windsurfers and wing foilers who want the forecast, the measurements and
the map together, for their home spot and anywhere they travel. It runs on a
Linux server, a NAS (Synology, Unraid) or a Raspberry Pi 4/5, amd64 and arm64; used in any browser
on desktop and phone, installable as an app.

- **Know which model to trust**: every model is checked against the station's measurements every
  hour; the page opens with the one that was closest there in the last 30 days
- **Forecast and TAF together, the measurements on the same page**: see whether
  today's forecast is holding
- **A wind map that is fine where it matters**: ICON-D2 at 2.2 km blended into ICON global and ECMWF
  without an edge, worldwide, five days ahead
- **"It works from 2 to 5 pm"**: your spot's wind directions and your kites and wings turn the
  forecast into a window, with a push or e-mail when it comes

## Features

In short per area; the details are on the linked page of the [documentation](https://firsttris.github.io/windfenster/).

| Area | What Windfenster does |
|---|---|
| 🌬️ [Station and point pages](https://firsttris.github.io/windfenster/user-guide.html#station-and-point-pages) | Every METAR airport in the world and every DWD wind station, plus any point by map click or [search](https://firsttris.github.io/windfenster/user-guide.html#finding-a-place); first of all when it blows in the next three days; the stations [near you](https://firsttris.github.io/windfenster/user-guide.html#finding-a-place); the ten days as three-hourly wind bars with gusts, main direction and the models' agreement; day cards hour by hour |
| 🧮 [Forecasts and models](https://firsttris.github.io/windfenster/forecasts.html) | Ten models (ICON-D2, ICON-CH1, ICON-CH2, ICON-2I, AROME, HARMONIE, ICON-EU, ECMWF, UKMO, GFS) and the [Windfenster mix](https://firsttris.github.io/windfenster/forecasts.html#the-windfenster-mix), weighted by how well each model hit at the station |
| 🎯 [Verification and ranking](https://firsttris.github.io/windfenster/forecasts.html#verification-and-ranking) | Model ranking per station ("Who hits here?") and automatic model choice from 30 days of verification |
| 📈 [Measurements](https://firsttris.github.io/windfenster/measurements.html) | Live wind (airports every 10 minutes, DWD stations every 30), the raw METAR translated, the [TAF in plain words](https://firsttris.github.io/windfenster/measurements.html#taf), the last ten days and [ten years of wind statistics](https://firsttris.github.io/windfenster/measurements.html#wind-statistics) per month (wind rose, windy days) |
| 🌊 [Water gauges](https://firsttris.github.io/windfenster/measurements.html#water-gauges-pegelonline) | Water levels from PEGELONLINE and the estimated current on the Rhine |
| 🗺️ [Wind map](https://firsttris.github.io/windfenster/wind-map.html) | Three models at once, the finest on top, blended without seams; WebGL particles that move with the map; wind or gusts in the Windfinder scale; stations with their live wind, timeline, shareable links |
| 🧭 [Basemap and relief](https://firsttris.github.io/windfenster/basemap.html) | From OpenStreetMap and Mapterhorn, cut by the server itself: no map service, no key |
| 🔔 [Spots, gear and alarms](https://firsttris.github.io/windfenster/accounts.html) | Saved spots with the wind directions that work there, your kites, wings and sails, both without an account too; [wind alarms](https://firsttris.github.io/windfenster/accounts.html#alarms) up to three days ahead from the forecast or live from the station, by Web Push and e-mail |
| 🛠️ [Admin page](https://firsttris.github.io/windfenster/admin.html) | Background tasks, data sources, the Open-Meteo budget and disk on one page; models, refresh, basemap and limits without a restart; accounts and sign-up; database backup, log, legal notice |
| 🔌 [API](https://firsttris.github.io/windfenster/api.html) | The JSON API the app itself uses |

Also: [passkeys](https://firsttris.github.io/windfenster/accounts.html#signing-in) or e-mail and password,
knots, m/s or km/h, German and English, light and dark, keyboard shortcuts on the map,
station pages with meta tags for search engines, installable as an app, the last state of the places you opened also without reception;
every source with its licence in [Data sources](https://firsttris.github.io/windfenster/data-sources.html).

### Which model to trust at your spot

Every hour Windfenster compares what each model predicted with what the station measured, and ranks
the models per station from the last 30 days. The station page opens with the model that was
closest there, the "Who hits here?" card shows the ranking, and the Windfenster mix weights the
models by it ([Verification and ranking](https://firsttris.github.io/windfenster/forecasts.html#verification-and-ranking)).

## Screenshots

<table>
  <tr>
    <td colspan="2"><a href="docs/screenshot-station.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-station-dark.png"><img src="docs/screenshot-station.png" alt="Station page of Karlsruhe Baden-Baden Airport: model chips, live METAR wind of 16 knots with gusts, the Rhine's water level, model agreement and the airport forecast (TAF) in plain words"></picture></a><br><sub><b>Station page</b>: live wind, water level, model agreement and the TAF in plain words</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshot-forecast.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-forecast-dark.png"><img src="docs/screenshot-forecast.png" alt="Ten-day wind forecast: quick view with three-hourly wind bars per day and day cards with wind, gusts, direction, TAF and weather"></picture></a><br><sub><b>Ten days</b>: three-hourly wind bars and day cards with the TAF</sub></td>
    <td width="50%"><a href="docs/screenshot-models.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-models-dark.png"><img src="docs/screenshot-models.png" alt="Weather models compared with the measured wind at the station, and the model ranking card"></picture></a><br><sub><b>Models compared</b>: against the measured wind, with the ranking</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshot-map-gusts.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-map-gusts.png"><img src="docs/screenshot-map-gusts-light.png" alt="Wind map with the gust layer: a storm over the British Isles in yellow, orange and red with moving particles"></picture></a><br><sub><b>Gusts on the map</b>: a storm over the British Isles</sub></td>
    <td width="50%"><a href="docs/screenshot-day-dark.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-day-dark.png"><img src="docs/screenshot-day-light.png" alt="A forecast day card, hour by hour with wind bars and gusts"></picture></a><br><sub><b>Day card</b>: hour by hour with wind bars and gusts</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshot-phone-map.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-phone-map.png"><img src="docs/screenshot-phone-map-light.png" alt="The wind map on a phone with the spot sheet folded to one line and the timeline" width="390"></picture></a><br><sub><b>On the phone</b>: the map with the spot sheet and the timeline</sub></td>
    <td width="50%"><a href="docs/screenshot-admin.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-admin.png"><img src="docs/screenshot-admin-light.png" alt="The admin page: the data folder by part, the rows of every table, backup and compacting of the database"></picture></a><br><sub><b>Admin page</b>: storage, database backup and compacting</sub></td>
  </tr>
</table>

## Windfenster and the alternatives

Windfenster is made for riders who want the forecast, the measurements and the map in one place, on
their own server.

| | What it is | Where Windfenster differs |
|---|---|---|
| [Windfinder](https://www.windfinder.com/) | Wind forecasts and live stations, app and website | Open source and self-hosted; shows which model was right at each station; TAF in the forecast table, measurements on the same page |
| [Windy](https://www.windy.com/) | Weather map with many models and layers | Focused on wind for water sports; ICON-D2 blended into the global models; spot alarms with your gear |
| [Windguru](https://www.windguru.cz/) | Forecast tables per spot | Model ranking from verification instead of choosing by hand; live wind and history next to it |
| [Open-Meteo](https://open-meteo.com/) | Open weather API | Windfenster is an app on top of it, adding measurements, verification, a map and alarms |

## Quick start

Windfenster is one container: the server, the web app and the database (SQLite) in one image,
`tristanteu/windfenster` (also `ghcr.io/firsttris/windfenster`), for amd64 and arm64. All it keeps
lives in one data folder; with the defaults it needs about 6 GB of disk.

Pick the way that suits your server:

- **Docker Compose:**
  `mkdir windfenster && cd windfenster && curl -O https://raw.githubusercontent.com/firsttris/windfenster/main/compose.yaml && docker compose up -d`.
  The settings go into `environment:` of `compose.yaml`, see [Docker Compose](https://firsttris.github.io/windfenster/installation.html#docker-compose).
- **Podman Quadlet:** the unit [`windfenster.container`](windfenster.container), its settings and the start at boot under
  [Podman Quadlet](https://firsttris.github.io/windfenster/installation.html#podman-quadlet-a-server-with-systemd).
- **Reaching it from outside:** a reverse proxy or Cloudflare Tunnel, see
  [Reaching it from outside](https://firsttris.github.io/windfenster/installation.html#reaching-it-from-outside).
- **From an agent:** give Claude Code or another coding agent this repository and SSH access to your
  server and say: "Set up Windfenster on my server, following the [installation guide](https://firsttris.github.io/windfenster/installation.html)."

Then open **http://localhost:8080** (or your domain), sign up, and make yourself admin with
`docker compose exec windfenster windfenster admin you@example.org`. The first station lists,
measurements and model runs come within minutes; the map's basemap and relief follow in the
background ([What happens on the first start](https://firsttris.github.io/windfenster/installation.html#what-happens-on-the-first-start)).
Every setting is in [Configuration](https://firsttris.github.io/windfenster/configuration.html), updates and backups in
[Installation](https://firsttris.github.io/windfenster/installation.html#updating).

> [!IMPORTANT]
> Set `WF_PUBLIC_URL` to the address people open before the first sign-up: passkeys belong to its
> domain, and e-mail confirmation links point there. Without it passkeys work on `http://localhost:8080` only.
> Back up `windfenster.db` and `vapid.pem` (the push key), see [Backup](https://firsttris.github.io/windfenster/installation.html#backup).

## FAQ

<details>
<summary><b>Is there an open-source alternative to Windfinder and Windy?</b></summary>

Yes: Windfenster is AGPL-licensed, runs as one Docker container and uses only open data. It does not
copy their data: everything comes from open sources ([Data sources](https://firsttris.github.io/windfenster/data-sources.html)).
</details>

<details>
<summary><b>What does Windfenster cost?</b></summary>

The software is free (AGPL); you need a server with about 6 GB of disk. The free Open-Meteo API is
for non-commercial use; commercially you need an Open-Meteo subscription or your own Open-Meteo.
</details>

<details>
<summary><b>Which weather model is best for kitesurfing at my spot?</b></summary>

Windfenster tells you: it compares every model with the station's measurements every hour and ranks
them per station. [Verification and ranking](https://firsttris.github.io/windfenster/forecasts.html#verification-and-ranking)
</details>

<details>
<summary><b>Which weather models does it use?</b></summary>

ICON-D2, ICON-CH1, ICON-CH2, ICON-2I, AROME and HARMONIE (1–2.2 km, Europe), ICON-EU (7 km, Europe
and the Mediterranean) and ECMWF IFS, UKMO Global and GFS (worldwide) for the forecast pages;
ICON-D2, ICON global and ECMWF IFS on the map. Plus the Windfenster mix.
</details>

<details>
<summary><b>Can I get a wind alarm for my spot?</b></summary>

Yes, by push (Android, desktop, iPhone from the home screen) and e-mail, ahead from the forecast or
when the station measures it, optionally only when your gear fits. [Alarms](https://firsttris.github.io/windfenster/accounts.html#alarms)
</details>

<details>
<summary><b>Does it work outside Germany?</b></summary>

Yes: the map and the global models cover the world, and every airport with METAR reports is a
station. The regional models and the DWD's wind stations are European; water gauges are German rivers.
</details>

<details>
<summary><b>Why do I see no particles on the map?</b></summary>

The map needs WebGL2. With *reduce motion* set in the system, arrows that stand still take the
particles' place. More in the [FAQ](https://firsttris.github.io/windfenster/faq.html#why-do-i-see-no-particles-on-the-map).
</details>

<details>
<summary><b>Where does the data come from, and is it up to date?</b></summary>

Measurements every 10 minutes (METAR) or 30 (DWD), TAFs every 30, forecasts after every new model run, the
map's fields every 10 minutes as the weather services publish them. Weather data by
[Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0), [DWD Open Data](https://opendata.dwd.de/) (CC BY 4.0) and
[ECMWF open data](https://www.ecmwf.int/en/forecasts/datasets/open-data) (CC BY 4.0); METAR and TAF from the
[Aviation Weather Center](https://aviationweather.gov/); water levels from [PEGELONLINE](https://www.pegelonline.wsv.de/);
map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors via [Protomaps](https://protomaps.com/);
relief from [Mapterhorn](https://mapterhorn.com/attribution). Every source with its licence:
[Data sources](https://firsttris.github.io/windfenster/data-sources.html).
</details>

## Documentation

Everything in detail, with search: **https://firsttris.github.io/windfenster/**. To start,
[User guide](https://firsttris.github.io/windfenster/user-guide.html) and
[Installation](https://firsttris.github.io/windfenster/installation.html); for the background,
[Forecasts and models](https://firsttris.github.io/windfenster/forecasts.html) and
[The wind map](https://firsttris.github.io/windfenster/wind-map.html) from GRIB2 to WebGL particles;
open questions in the [FAQ](https://firsttris.github.io/windfenster/faq.html).

## Development

[![Rust](https://img.shields.io/badge/Rust-b7410e?logo=rust&logoColor=white)](https://www.rust-lang.org)
[![axum](https://img.shields.io/badge/axum-SQLite%20%7C%20sqlx-003b57?logo=sqlite&logoColor=white)](https://github.com/tokio-rs/axum)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Bun](https://img.shields.io/badge/Bun-000000?logo=bun&logoColor=white)](https://bun.com)
[![React](https://img.shields.io/badge/React-149eca?logo=react&logoColor=white)](https://react.dev)
[![TanStack](https://img.shields.io/badge/TanStack-Router%20%7C%20Query-ff4154?logo=reactquery&logoColor=white)](https://tanstack.com)
[![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)](https://vite.dev)
[![MapLibre](https://img.shields.io/badge/MapLibre-WebGL2-396cb2?logo=maplibre&logoColor=white)](https://maplibre.org)

Requirements: Rust (stable) and [Bun](https://bun.com) 1.4 or newer (the version CI and the image use is `packageManager` in `package.json`).

```bash
git clone https://github.com/firsttris/windfenster && cd windfenster
bun install
bun run dev   # server on :8080, web app with hot reload on :5173
```

How the pieces fit is in [Architecture](https://firsttris.github.io/windfenster/architecture.html), tests, checks and releases in
[Development](https://firsttris.github.io/windfenster/development.html).

| Part | What it holds |
|---|---|
| `crates/wf-core` | The domain without input or output of its own: models, units, stations and places on the 0.01° grid, forecasts, measurements, verification and the mix, accounts, spots, gear, alarm rules, database queries |
| `crates/wf-ingest` | Fetching: Open-Meteo, station lists, METAR and DWD measurements, TAFs, PEGELONLINE, the archives for the wind statistics, and the scheduler |
| `crates/wf-map` | The wind map's data: GRIB2 from the DWD and ECMWF decoded into textures; cutting the basemap and relief |
| `crates/wf-alarm` | Alarms: forecast windows, live checks from the measurements, Web Push and e-mail |
| `crates/wf-api` | The HTTP side (axum): JSON API, caches, the map's files and tiles, station pages for search engines, the embedded SPA |
| `crates/windfenster` | The binary: `serve`, `migrate`, `import-stations`, `probe`, `admin` |
| `web` | The web app: React, Vite, TanStack Router and Query, Tailwind, MapLibre, WebGL2, Paraglide |

## Contributing

Issues and pull requests are welcome. A good bug report names the station or place, the time and
what you expected; for the map, the browser and graphics card. Please run the checks listed in
[Development](https://firsttris.github.io/windfenster/development.html) before opening a pull request.

---

<div align="center">

⭐ **Like Windfenster?** A [star on GitHub](https://github.com/firsttris/windfenster) helps others find it.

[Report a bug](https://github.com/firsttris/windfenster/issues/new) &nbsp;·&nbsp; [Request a feature](https://github.com/firsttris/windfenster/issues/new) &nbsp;·&nbsp; [Documentation](https://firsttris.github.io/windfenster/)

More open-source apps for your own server: **[Spielstand](https://github.com/firsttris/spielstand)** (game save sync), **[Schwarm](https://github.com/firsttris/schwarm)** (qBittorrent web UI), **[Haben](https://github.com/Speicherstadt/haben)** (bookkeeping)

<sub>License: <a href="LICENSE">AGPL-3.0</a> · © Tristan Teufel and contributors<br>
Changed versions you pass on or run for others must offer their source code under the AGPL; a commercial license without these obligations is available via <a href="https://teufel-it.de">teufel-it.de</a>.<br>
Weather data by <a href="https://open-meteo.com/">Open-Meteo.com</a>, <a href="https://opendata.dwd.de/">DWD Open Data</a> and <a href="https://www.ecmwf.int/en/forecasts/datasets/open-data">ECMWF open data</a> (CC BY 4.0); map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors; all sources in <a href="https://firsttris.github.io/windfenster/data-sources.html">Data sources</a>.<br>
Windfenster is not affiliated with Windfinder, Windy, Windguru, Open-Meteo, the Deutscher Wetterdienst or any other weather service.</sub>

</div>
