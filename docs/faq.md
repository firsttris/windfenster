---
description: Questions about Windfenster - an open-source alternative to Windfinder and Windy, self-hosting, which models it uses, wind alarms, costs and data.
---

# FAQ

## Is there an open-source alternative to Windfinder and Windy?

Yes, Windfenster: AGPL-licensed, on your own server, with open [data sources](data-sources.md)
rather than Windfinder's or Windy's data.

## How is Windfenster different from Windfinder and Windy?

- **Which model was right:** checked hourly at each station. From 14 days on, the page opens with
  the best one ([how](forecasts.md#verification-and-ranking)).
- **Forecast, TAF and measurements on one page**, so you see whether the forecast holds today.
- **Fine map:** ICON-D2 at 2.2 km blends into the global models; town zoom keeps the wind's colours.
- **Your gear and spot directions** give answers like "it works from 14 to 17".
- **No tracking, no ads.**

## Can I self-host it, for free?

Yes: one Docker container on amd64 or arm64, about 6 GB of disk with the defaults
([Installation](installation.md)).

> [!WARNING]
> The free Open-Meteo API is for non-commercial use only. Commercial use needs an Open-Meteo
> subscription or your own Open-Meteo.

## Which weather models does it use?

- **Regional** (1–2.2 km, Europe): ICON-D2, ICON-CH1, ICON-CH2, ICON-2I, AROME, HARMONIE.
- **Europe and the Mediterranean** (7 km): ICON-EU.
- **Worldwide:** ECMWF IFS, UKMO Global, GFS.
- **Mix:** all of them, weighted by how well each hit at the station.
- **Wind map:** ICON-D2, ICON global, ECMWF IFS.

## Does it work outside Germany?

Yes: the map, the global models and every airport with METAR reports, worldwide. Regional models,
ICON-EU and DWD wind stations are European only; water gauges are on German rivers.

## How do I run my server without editing files?

On the [admin page](admin.md): data sources, Open-Meteo budget, map downloads, models, accounts,
sign-up, backups and log. Make the first admin [on the server](admin.md#the-first-admin) with
`windfenster admin you@example.org`. Settings set by the environment stay locked there.

## Can I get a wind alarm for my kite spot?

Yes: save the spot with its wind directions, enter your kites or wings and set the alarm. It tells
you from the forecast and/or when the station measures the wind, by push (Android, desktop, iPhone
from the home screen) and e-mail ([Alarms](accounts.md#alarms)).

## Why does the map look coarse when I zoom in?

By default the server cuts the basemap for Europe to zoom 8, in full detail 20 km around stations
and opened places. Raise `WF_BASEMAP_ZOOM` or
[cut your own area deeper](basemap.md#changing-the-depth).

## Why do I see no particles on the map?

- The map needs WebGL2.
- Chrome and Brave on Linux with an AMD card: update Windfenster to v0.1.6 or newer.
- With *reduce motion* set in the system, still arrows replace the particles.

## Where does the data come from, and is it up to date?

- **METAR** every 10 minutes, **DWD measurements and TAFs** every 30.
- **Forecasts** after every new model run.
- **Wind map** checked every 10 minutes, as the weather services publish.

Sources and licences: [Data sources](data-sources.md).
