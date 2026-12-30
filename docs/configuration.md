---
description: "Windfenster's environment variables: data folder, public address, map depth, alarm e-mail and Open-Meteo."
---

# Configuration

Nothing needs setting to start; set `WF_PUBLIC_URL` before people sign up. Settings are
environment variables:

- Docker: `environment:` in `compose.yaml`
- Podman: `Environment=` lines in the Quadlet unit
- Development: `.env`

Many can also be changed [on the admin page](admin.md#settings-the-environment-wins) without a
restart; a variable that is set wins and shows locked there.

## All variables

| Variable | Default | |
|---|---|---|
| `WF_DATA_DIR` | `/data` | Database and map textures |
| `WF_LISTEN` | `0.0.0.0:8080` | Address of the HTTP server |
| `WF_PUBLIC_URL` | | Public address, e.g. `https://windfenster.example`: canonical links and the passkeys' domain; without it passkeys work on `http://localhost:8080` only |
| `WF_UID`, `WF_GID` | 10001 (Docker) | Server's user; gets the data folder on start. Rootless Podman: only when set ([Without root](installation.md#without-root)) |
| `WF_CLIENT_IP_HEADER` | `CF-Connecting-IP` | Client address header for per-client limits: `CF-Connecting-IP` behind Cloudflare Tunnel, `X-Forwarded-For` behind Caddy or nginx open to the internet (its last entry counts), `none` for the connection's address |
| `OPEN_METEO_API_KEY` | | Open-Meteo key; without one the free, non-commercial API is used |
| `OPEN_METEO_BASE_URL` | | Own Open-Meteo instance |
| `OPEN_METEO_GEOCODING_URL` | | Own Open-Meteo geocoding instance (place search) |
| `WF_OPEN_METEO_DAILY_BUDGET` | 9,000 without key, no limit with one | Open-Meteo calls per day |
| `WF_MODELS` | all | Models to use, comma-separated Open-Meteo ids; an unknown id stops the start |
| `WF_TRACKED_STATIONS` | `edsb,lgrp` | Station slugs kept current and verified even unopened |
| `WF_SCHEDULER` | `true` | Background jobs: station lists weekly, model runs every 5 minutes, METARs and water gauges every 10, TAFs and DWD measurements every 30, verification hourly |
| `WF_SOURCES` | – | For tests: every outside data source under this one address |
| `WF_MAP` | `true` | The wind map (ICON-D2, ICON global, ECMWF IFS), checked every 10 minutes; `false` turns it off |
| `WF_ICON_GLOBAL` | `true` | ICON global on the map (13 km, hourly to +78 h, to +120 h): about 1.1 GB to fetch per run (00 and 12 UTC), 1.5 GB on disk; `false` leaves the world to ECMWF and removes its runs from disk |
| `WF_BASEMAP` | `auto` | Detailed basemap and relief: `auto` makes them (Protomaps, Mapterhorn) unless you put a basemap in place; `ask` waits for an admin's OK on the admin page; `off` leaves it to you and also stops relief and detail spots |
| `WF_BASEMAP_WORLD_ZOOM` | `7` | World basemap zoom (4 to 12): 6 is 45 MB, 7 about 150 MB, each level 3–4× more |
| `WF_BASEMAP_REGION` | `-25,27,45,72` | Deeper region (Europe): `west,south,east,north` in degrees, or `none` |
| `WF_BASEMAP_ZOOM` | `8` | Region zoom (6 to 15): 8 is about 190 MB for Europe, 12 about 7 GB, each level about 4× more; from 14 full detail, no spots there |
| `WF_BASEMAP_SPOTS` | `60` | Most detail spots (zoom 14, where people look), 2 to 17 MB each; `0` makes none |
| `WF_SMTP_URL` | | SMTP server for [alarm e-mails](#e-mail-for-alarms); without it alarms go by push only |
| `WF_MAIL_FROM` | | Sender, e.g. `Windfenster <alarm@example.org>`; needed with `WF_SMTP_URL` |
| `WF_TERRAIN_ZOOM` | `7` | World relief zoom (1 to 12): 6 is 278 MB, 7 is 948 MB, each level 3–4× more; `0` turns it off |
| `RUST_LOG` | `info,sqlx=warn` | Log level |

## Common setups

=== "Small (a Raspberry Pi)"

    ```ini
    WF_PUBLIC_URL=https://wind.example
    WF_ICON_GLOBAL=false        # ECMWF for the world: 2.2 GB less to download a day
    WF_TERRAIN_ZOOM=6           # relief 278 MB instead of 948 MB
    ```

=== "Your own area in full detail"

    ```ini
    WF_BASEMAP_REGION=7.5,47.5,9.0,49.5   # the Upper Rhine: west,south,east,north
    WF_BASEMAP_ZOOM=15                    # every street and building there, about 210 MB
    ```

=== "A large server"

    ```ini
    WF_BASEMAP_WORLD_ZOOM=8
    WF_BASEMAP_ZOOM=12      # Europe with every town's streets, about 7 GB
    WF_BASEMAP_SPOTS=500
    WF_TERRAIN_ZOOM=8
    ```

A changed zoom or region is cut again a minute after the next start; see
[The basemap and relief](basemap.md#changing-the-depth).

## Open-Meteo: free or with a key

Forecasts per place come from Open-Meteo.

> [!WARNING]
> The free API is for **non-commercial use** only. Commercial or larger instances need an
> [Open-Meteo subscription](https://open-meteo.com/en/pricing) (`OPEN_METEO_API_KEY`) or their own
> Open-Meteo (`OPEN_METEO_BASE_URL`).

Without a key, Windfenster keeps to `WF_OPEN_METEO_DAILY_BUDGET` (9,000 of the about 10,000 free
calls, counted per UTC day, also across restarts): enough for a few hundred regularly viewed
places. So that nobody uses it up alone, these limits apply per client (by its address, see
`WF_CLIENT_IP_HEADER`):

| Limit | Value |
|---|---|
| New places the server has to fetch | 30 an hour, 100 a day |
| Share of the budget for such openings | two thirds; the rest keeps used places current |
| Place searches sent to the geocoder | 300 an hour; beyond, the search finds stations only |

How the calls are spent: [Forecasts and models](forecasts.md#how-forecasts-are-fetched).

## E-mail for alarms

Push alarms need no setup. For e-mail, set `WF_SMTP_URL` and `WF_MAIL_FROM`:

```ini
# TLS on port 465
WF_SMTP_URL=smtps://alarm%40example.org:PASSWORD@smtp.example.org:465
# or STARTTLS on port 587
WF_SMTP_URL=smtp://alarm%40example.org:PASSWORD@smtp.example.org:587?tls=required
WF_MAIL_FROM=Windfenster <alarm@example.org>
```

An `@` in the user name is written `%40`.

Alarm e-mails go only to confirmed addresses. The confirmation link (valid 24 hours) points to
`/confirm-email` on `WF_PUBLIC_URL`, so that must be set. Addresses stored up to version 0.1.8
count as confirmed.

| Mail limit | Value |
|---|---|
| Confirmation mails | one per address in ten minutes, 200 a day per server |
| All mails (confirmations, alarms, tests) | 500 per UTC day; then alarms go by push only until the next day |

## The binary's commands

| Command | What it does |
|---|---|
| `windfenster serve` | the default: migrates the database, serves API and web app, keeps data current |
| `windfenster migrate` | migrates and exits |
| `windfenster import-stations` | fetches station lists and water gauges now |
| `windfenster probe --lat 48.78 --lon 8.08` | prints what Open-Meteo returns for every model at a point |
| `windfenster admin <e-mail, name or #id>` | makes the account an admin (`--remove` takes the role, `--list` shows the admins); see [The admin page](admin.md) |

In the container: `docker compose exec windfenster windfenster probe --lat 48.78 --lon 8.08`.
