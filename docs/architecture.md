---
description: How Windfenster is built - one Rust binary with the React app inside, SQLite, background loops and the data flow from the weather services to the browser.
---

# Architecture

Windfenster is **one Rust binary**: it serves a JSON API and the React app built into it, keeps an
SQLite database and runs background loops that fetch forecasts, measurements and the map's model
fields. The browser does the drawing, the wind map in WebGL2.

```mermaid
flowchart LR
  subgraph Sources
    OM[Open-Meteo<br>point forecasts]
    AWC[aviationweather.gov<br>METAR, TAF]
    DWD[DWD Open Data<br>10-min wind, ICON-D2, ICON global]
    ECMWF[ECMWF open data<br>IFS 0.25°]
    PEG[PEGELONLINE<br>water levels]
    PM[Protomaps / Mapterhorn<br>basemap, relief]
  end
  subgraph Server["windfenster (one binary)"]
    ING[wf-ingest<br>scheduler]
    MAP[wf-map<br>GRIB2 → textures,<br>basemap cutting]
    ALM[wf-alarm]
    CORE[wf-core<br>verification, mix,<br>models, database]
    API[wf-api<br>axum + embedded SPA]
    DB[(SQLite)]
    FILES[(map files<br>on disk)]
  end
  Browser[Browser<br>React + MapLibre + WebGL2]
  OM & AWC & DWD & PEG --> ING
  DWD & ECMWF & PM --> MAP
  ING --> CORE --> DB
  MAP --> FILES
  ALM --> DB
  FILES --> ALM
  DB & FILES --> API --> Browser
```

## The crates

| Crate | What it does |
|---|---|
| `wf-core` | The domain, without input or output of its own: models, units, stations and places, forecasts, measurements, TAF, gauges, verification and the mix, accounts, favourites, gear, alarm rules, database queries |
| `wf-ingest` | Fetching (Open-Meteo forecasts and place search, station lists, METAR, DWD, TAF, PEGELONLINE, archives for the wind statistics) and the **scheduler** |
| `wf-map` | The wind map's data (GRIB2 to textures, runs on disk) and cutting the basemap and relief |
| `wf-alarm` | Alarms: forecast windows from the spot's stored forecasts (else the map's fields), live checks from measurements, Web Push and e-mail |
| `wf-api` | HTTP with [axum](https://github.com/tokio-rs/axum): API, caches, map files and tiles, station pages with meta tags, the embedded app |
| `windfenster` | The binary (`serve`, `migrate`, `import-stations`, `probe`, `admin`): reads the configuration, starts the loops |

## The web app

`web/` is built with Vite:

- [TanStack Router](https://tanstack.com/router) (file-based) and [TanStack Query](https://tanstack.com/query)
- Tailwind CSS v4 with shadcn/ui
- [Paraglide JS](https://inlang.com/m/gerre34r/library-inlang-paraglideJs) for German and English
- [MapLibre GL JS](https://maplibre.org/) for the map, own WebGL2 code for the wind

The code is written against React 19, but the build runs it on
[TanStack Redact](https://github.com/TanStack/redact), a smaller runtime with the same API that renders
synchronously. Removing `redact()` from `vite.config.ts` goes back to React.

| Folder | Holds |
|---|---|
| `src/routes/` | the pages |
| `src/components/forecast/` | the ten days: quick view, day cards, model chips |
| `src/components/map/` | the map: colour field, particles, pins, timeline, spot card |
| `src/components/live/`, `verification/` | live tile, history and statistics; comparison chart, ranking, agreement |
| `src/lib/` | logic without UI, tested with Vitest |
| `src/bindings/` | the API's types, generated from Rust |
| `messages/` | every text, `de.json` and `en.json` |

The API never sends prose, only codes (`ErrorCode`, `Notice`). The app maps each to a text in the
viewer's language; a missing mapping fails the type check.

## Shared types

API types are Rust structs that derive `ts_rs::TS`. `cargo test` writes them to `web/src/bindings`
with [ts-rs](https://github.com/Aleph-Alpha/ts-rs), so a field renamed on the server breaks the
app's type check, not its users. CI fails when the committed bindings are out of date.

## The database

SQLite through [sqlx](https://github.com/launchbadge/sqlx). The migrations in `migrations/` are applied
on start.

> [!WARNING]
> Never change a pushed migration: sqlx checks the checksums and an existing database would refuse to start.

| Tables | Hold |
|---|---|
| `station`, `place`, `model`, `model_run` | stations (METAR, DWD), grid points, models and their runs |
| `forecast_series` | one row per place, model and run: hourly wind, gusts, direction, weather |
| `observation`, `taf` | measurements and airport forecasts, 13 months at watched stations |
| `gauge` | water levels, the newest per gauge |
| `verification_daily` | each model's errors per station, UTC day and lead time |
| `wind_stats` | the ten-year summary per station |
| `account`, `passkey`, `session`, `email_confirmation` | accounts; WebAuthn credentials (with browser, system and the user's name for them); sessions and confirmation links |
| `favorite`, `gear`, `alarm`, `push_subscription`, `alarm_sent` | spots, gear, alarms and what was sent |
| `setting`, `admin_log`, `invite`, `alarm_delivery`, `usage_daily` | the admin page: changed settings, admin actions, invitations, alarm messages handed to a channel, daily counters (Open-Meteo calls, e-mails) |

Sessions are stored as the token's hash only. The wind map's fields are **files**, not rows
([The wind map](wind-map.md#from-grib2-to-a-texture)), and so are the basemap and relief (PMTiles).

## Places and units

- **Places:** forecasts are stored per point on the 0.01° grid (`wf_core::geo::GridPoint`). A station
  uses the grid point of its coordinates, so a click next to it shares its forecast.
- **Units:** the server stores and sends wind in **knots**; the app converts to m/s or km/h.

## The background loops

`windfenster serve` starts them next to the HTTP server (`WF_SCHEDULER=false` turns them off):

| Every | What |
|---|---|
| 5 min | new model runs on Open-Meteo; refresh the places opened within 7 days (the default) |
| 10 min | METARs (one file), PEGELONLINE gauges; the map's models (ICON global in its own loop); alarms |
| 30 min | TAFs; DWD 10-minute values for watched stations |
| hourly | verification of every model at every station with measurements; cleanup of old data |
| daily | basemap and relief, rebuilt when old or their settings changed; look for a newer release |
| a minute | detail basemap spots around places people look at, two at a time |
| weekly | station lists |

- **Settings** changed on the admin page apply without a restart. A set environment variable wins over
  a stored value, which wins over the default (`wf_core::admin::settings`).
- **Status:** every loop reports its runs and each source's answers to a board in memory
  (`wf_core::status`), with the last 500 warnings and errors. The admin page reads it and can start a task now.
- **Hangs and crashes:** scheduler steps have a time limit (METARs and gauges 2 minutes, per-station fetches 5,
  forecast refresh 10, station lists 15); a hung source is tried again next turn. A loop that panics
  starts again a minute later.

Details: [Forecasts and models](forecasts.md), [Measurements](measurements.md),
[The wind map](wind-map.md), [The basemap](basemap.md), [Accounts and alarms](accounts.md).

## Pages for search engines

The server fills `/station/{slug}` with the station's title, description, Open Graph tags and JSON-LD
(`wf-api/src/meta.rs`), so link previews and search results show its name and region.

## What a page may do

Every answer carries a Content-Security-Policy and companion headers (`crates/wf-api/src/security.rs`):

- only the build's own scripts run, plus the inline theme script, let in by its hash
  (`web/scripts/script-hashes.mjs`);
- nothing loads from another host, no other site can frame the app, no file type is guessed.

> [!NOTE]
> A proxy that adds its own scripts (Cloudflare's Web Analytics or Rocket Loader) has them blocked:
> turn that off there. HTTPS and `Strict-Transport-Security` are the proxy's job.

## Caches

- **Browser:** the service worker (`web/public/sw.js`) keeps the built files (cache first) and the last
  answers for places opened (network first, at most 80). A kept answer carries `x-stored-at`, which
  dates the line above the page (`web/src/lib/offline.ts`); while it shows, the page asks again every
  30 seconds. A write refreshes the kept list, and signing out drops everything of the account.
- **Server memory** ([moka](https://github.com/moka-rs/moka)): forecasts per place, place searches,
  rankings, map pins, gauge histories, ICON global pieces. Map textures are sent as immutable.
- **Compression:** the build gives every text file a Brotli and a gzip copy
  (`web/scripts/precompress.mjs`), so the server never compresses them per visitor. Browsers ask for
  Brotli over HTTPS only; over plain `http://` they get gzip.
