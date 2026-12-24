---
title: Open-source wind forecast and wind map for kitesurfing, windsurfing and wing foiling
description: >-
  Windfenster is an open-source, self-hosted wind forecast and live wind map for kitesurfing,
  windsurfing and wing foiling, with measured wind, ten weather models and a model ranking per
  station.
hide:
  - navigation
  - toc
---

<!-- The page to pass on: what Windfenster does, in pictures. Installing and the details are on the
     linked pages; the pictures come from the app against the stand-in with bun run screenshots
     (development.md), each in both themes: name.png and name-light.png or name-dark.png. -->

<div class="showcase-hero" markdown>

<p class="showcase-kicker">Wind forecast and wind map, self-hosted</p>

# Know when the wind comes.

<p class="showcase-claim">Measured wind, ten weather models and an animated wind map, for every wind
station and any spot on earth; each station shows which model was closest to the measurements there.
One Docker container, no cloud, no tracking, no API key.</p>

[Get started](installation.md){ .md-button .md-button--primary } [Source on GitHub](https://github.com/firsttris/windfenster){ .md-button }

<p class="showcase-hinweis" markdown>For kitesurfing, windsurfing and wing foiling, open source. [All pages at a glance](overview.md)</p>

</div>

<div class="showcase-shot showcase-shot--hero" markdown>
![Windfenster wind map: a low west of Ireland as a colour field with moving wind particles over Europe, the models ICON-D2, ICON global and ECMWF IFS, and a spot card with the coming hours at Karlsruhe Baden-Baden Airport](screenshot-light.png#only-light){ width="1440" height="900" }
![Windfenster wind map: a low west of Ireland as a colour field with moving wind particles over Europe, the models ICON-D2, ICON global and ECMWF IFS, and a spot card with the coming hours at Karlsruhe Baden-Baden Airport](screenshot.png#only-dark){ width="1440" height="900" }
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Station page</span>

## Live wind, the TAF and the ten days

Every METAR airport in the world and every DWD wind station, plus any point by map click or search:
the live wind every 10 minutes, the airport forecast in plain words, the water level of the nearby
river, and the ten days at a glance.

[Station and point pages](user-guide.md#station-and-point-pages)
</div>
<div class="showcase-shot" markdown>
![Station page of Karlsruhe Baden-Baden Airport: model chips, live METAR wind of 16 knots with gusts, the Rhine's water level, model agreement and the airport forecast (TAF) in plain words](screenshot-station.png#only-light){ width="1440" height="900" loading="lazy" }
![Station page of Karlsruhe Baden-Baden Airport: model chips, live METAR wind of 16 knots with gusts, the Rhine's water level, model agreement and the airport forecast (TAF) in plain words](screenshot-station-dark.png#only-dark){ width="1440" height="900" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Forecast</span>

## Is today's forecast holding?

Three-hourly wind bars for ten days, then every day as a card: wind and gusts, direction and
weather, hour by hour, with the measured wind and the TAF in the same table.

[Station and point pages](user-guide.md#station-and-point-pages)
</div>
<div class="showcase-shot" markdown>
![Ten-day wind forecast: quick view with three-hourly wind bars per day and day cards with wind, gusts, direction, measured values, TAF and weather](screenshot-forecast.png#only-light){ width="1440" height="1400" loading="lazy" }
![Ten-day wind forecast: quick view with three-hourly wind bars per day and day cards with wind, gusts, direction, measured values, TAF and weather](screenshot-forecast-dark.png#only-dark){ width="1440" height="1400" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Who hits here?</span>

## Know which model to trust

Every hour each model is compared with what the station measured, and ranked from the last 30
days. The station page opens with the model that was closest there; the Windfenster mix weights
the models by it.

[Verification and ranking](forecasts.md#verification-and-ranking)
</div>
<div class="showcase-shot showcase-shot--ganz" markdown>
![Weather models compared with the measured wind at the station, and the model ranking card](screenshot-models.png#only-light){ width="1313" height="371" loading="lazy" }
![Weather models compared with the measured wind at the station, and the model ranking card](screenshot-models-dark.png#only-dark){ width="1313" height="371" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Wind map</span>

## Fine where it matters, worldwide

ICON-D2 at 2.2 km blended into ICON global and ECMWF without an edge, five days ahead. WebGL
particles that move with the map, wind or gusts in the Windfinder scale, and the stations with
their live wind.

[The wind map](wind-map.md)
</div>
<div class="showcase-shot" markdown>
![Wind map with the gust layer: a storm over the British Isles in yellow, orange and red with moving particles](screenshot-map-gusts-light.png#only-light){ width="1440" height="900" loading="lazy" }
![Wind map with the gust layer: a storm over the British Isles in yellow, orange and red with moving particles](screenshot-map-gusts.png#only-dark){ width="1440" height="900" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">On the phone</span>

## At the beach, in the browser

The map with the spot sheet folded to one line and the timeline, the ten days as a strip. Installable
as an app, with alarms by push.

[User guide](user-guide.md)
</div>
<div class="showcase-shot showcase-shot--ganz showcase-shot--telefon" markdown>
![The wind map on a phone with the spot sheet folded to one line and the timeline](screenshot-phone-map-light.png#only-light){ width="390" height="844" loading="lazy" }
![The wind map on a phone with the spot sheet folded to one line and the timeline](screenshot-phone-map.png#only-dark){ width="390" height="844" loading="lazy" }
</div>
</div>

<div class="showcase-center" markdown>

<span class="showcase-kicker">More</span>

## Around the forecast

</div>

<div class="showcase-cards showcase-cards--sechs" markdown>
<div markdown>
**Spots, gear and alarms**

Your spot's wind directions and your kites and wings turn the forecast into a window, with a
push or an e-mail when it comes. [Alarms](accounts.md#alarms)
</div>
<div markdown>
**Measurements and TAF**

The raw METAR translated, the TAF in plain words, the last ten days.
[Measurements](measurements.md)
</div>
<div markdown>
**Ten years of statistics**

Wind rose and windy days per month for every station.
[Wind statistics](measurements.md#wind-statistics)
</div>
<div markdown>
**Water gauges**

Water levels from PEGELONLINE and the estimated current on the Rhine.
[Water gauges](measurements.md#water-gauges-pegelonline)
</div>
<div markdown>
**Admin page**

Background tasks, data sources, the Open-Meteo budget and disk on one page. [Admin page](admin.md)
</div>
<div markdown>
**API**

The JSON API the app itself uses. [API](api.md)
</div>
</div>

<div class="showcase-center" markdown>

## And why Windfenster?

<p class="showcase-claim">Three apps before every session are two too many.</p>

</div>

<div class="showcase-cards showcase-cards--sechs" markdown>
<div markdown>
**Ten models**

ICON-D2, ICON-CH1, ICON-CH2, ICON-2I, AROME, HARMONIE, ICON-EU, ECMWF, UKMO and GFS.
[Forecasts](forecasts.md)
</div>
<div markdown>
**Your own server**

One container for amd64 and arm64, on a server, NAS or Raspberry Pi 4/5.
[Installation](installation.md)
</div>
<div markdown>
**No map service, no key**

The server cuts its own basemap and relief from OpenStreetMap and Mapterhorn. [Basemap](basemap.md)
</div>
<div markdown>
**Open data**

Open-Meteo, DWD, ECMWF, METAR, PEGELONLINE, each with its licence. [Data sources](data-sources.md)
</div>
<div markdown>
**Passkeys**

Or e-mail and password; knots, m/s or km/h, German and English, light and dark.
</div>
<div markdown>
**Open source**

AGPL-3.0; issues and pull requests welcome. [Development](development.md)
</div>
</div>

<div class="showcase-hero" markdown>

## Your spot. <span class="showcase-akzent">Your server.</span>

<p class="showcase-claim">One container with Docker Compose; then open port 8080 and sign up:</p>

```bash
mkdir windfenster && cd windfenster
curl -O https://raw.githubusercontent.com/firsttris/windfenster/main/compose.yaml
docker compose up -d
```

[Install](installation.md){ .md-button .md-button--primary } [Source on GitHub](https://github.com/firsttris/windfenster){ .md-button }

</div>
