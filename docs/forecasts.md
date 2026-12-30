---
description: Up to ten weather models per spot, ten days ahead, and how Windfenster finds the one that is closest to the wind measured there.
---

# Forecasts and models

A station or point page shows up to ten weather models side by side. It opens with the one that was
[closest to the measurements](#verification-and-ranking) there, once there is enough data.

## The models

| Model | By | Resolution | Ahead | Runs a day | Class |
|---|---|---|---|---|---|
| ICON-D2 | DWD | 2.2 km | 48 h | 8 | Super: Germany, Alps |
| ICON-CH1 | MeteoSwiss | 1 km | 33 h | 8 | Super: Alps |
| ICON-CH2 | MeteoSwiss | 2 km | 5 days | 4 | Super: Alps |
| AROME | Météo-France | 1.5 km | 51 h | 8 | Super: France |
| HARMONIE | DMI | 2 km | 60 h | 8 | Super: Europe |
| ICON-2I | ItaliaMeteo | 2.2 km | 72 h | 2 | Super: Italy, Lake Garda, Sardinia, Sicily, Adriatic |
| ECMWF IFS | ECMWF | 25 km | 15 days | 4 | World |
| UKMO Global | Met Office | 10 km | 7 days | 4 | World |
| ICON-EU | DWD | 7 km | 5 days | 8 | Europe, Mediterranean, North Africa |
| GFS | NOAA | 13 km | 16 days | 4 | World |

**Super** (Superforecast) models are 3 km or finer and regional; all others count as **Forecast**.
ICON-EU (7 km) is the finest where the Super ones stop, as around the whole Mediterranean.

*Models explained* in the app (`/models`) says which to look at first in your area. Operators limit
the list with `WF_MODELS`, or on the [admin page](admin.md#forecasts) when it is not set.

## How forecasts are fetched

Only the server asks [Open-Meteo](https://open-meteo.com/), never your browser. A place (a station,
or a point on the 0.01° grid) is fetched **when someone opens it, once per model run**:

- places opened within the last seven days are refreshed after every new run;
- points nobody opened for two days are dropped;
- a regional model without values at a place is asked there again a day later.

The free API allows about 10,000 calls a day; `WF_OPEN_METEO_DAILY_BUDGET` is 9,000 by default. New
places may use two thirds of it, at most 30 an hour and 100 a day per client
([limits](configuration.md#open-meteo-free-or-with-a-key)). The admin page shows today and the last
14 days, and changes these numbers without a restart.

`windfenster probe --lat … --lon …` prints what Open-Meteo returns for every model at a place.

## The ten days

- **Today and tomorrow:** hourly from 7 to 19 with a Super model or the Mix, else every 3 hours.
- **Days 3 to 7:** every 3 hours around the clock (8 columns).
- **Days 8 to 10:** the same, marked *Trend*.

Where the selected model does not reach, a global one fills in. A day it has only in part comes whole
from another; with a Super model selected, for today and tomorrow the next Super model first
(ICON-CH1 ends after 33 hours).

The **quick view** shows the days every 3 hours, with the main direction (mean of the wind vectors)
and strongest wind while the sun is up (the whole day where it does not rise).

## Verification and ranking

Every hour Windfenster checks each station's stored forecasts against the measurements (the nearest
one within 20 minutes):

- **mean wind**: absolute error and bias in kn;
- **direction**: the angle between them, from 5 kn measured on;
- **"14 kn or more"**: whether both said so.

A run counts only for the hours after it was fetched. Errors are split by lead time: 0–24, 24–48 and
48–72 hours. The [TAF](measurements.md#taf) counts as a model of its own, from its issue time.

```mermaid
flowchart LR
  F[stored forecasts<br>per run] --> P{pair each hour<br>with the nearest<br>measurement ±20 min}
  O[measurements] --> P
  P --> E[errors per station,<br>model, day, lead time]
  E --> R[ranking:<br>MAE of the first day,<br>last 30 days]
  E --> A[auto choice]
  E --> W[mix weights<br>1/MAE²]
```

**Who hits at …?** ranks the models by mean absolute error, first day ahead, last 30 days:

- Models with 14 days or more are compared **on the days they all have** (if those are 14 or more).
- From 14 days, each entry says which way the model errs (from 1 kn) and, from ten such hours, how
  many "14 kn or more" hours it caught and how many of its forecasts were false alarms.
- A point takes the ranking of a station at most 5 km away.
- The model chips show place and error; from 14 days they are ordered by it within their group.

**Auto choice**, the model the page opens with:

| | From 14 days of data | Before that, the first of |
|---|---|---|
| Page opens with | the regional model with the lowest error for 0–24 h | ICON-D2, ICON-CH1, ICON-2I, AROME, ICON-CH2, HARMONIE, then ECMWF IFS, UKMO Global, ICON-EU, GFS |
| *Forecast* (ten days) | the global model with the lowest error for 48–72 h that reaches the ten days | ECMWF IFS, then GFS |

A saved spot can name its own model (the spot's dialog, *Starting model*). Where that model has no
values, the auto choice holds.

## The Windfenster mix

Per hour, the weighted mean of every model with a value:

- **Weight:** 1/MAE² of the model at the station for that lead time (all alike before 14 days).
- **Correction:** from 14 days, the model's mean error is taken off first, wind and gusts alike (only
  in the mix).
- **Direction:** that of the mean wind vector.

The mix is verified like a model. It opens the page only where it beat the best single model.

## Do the models agree?

The **spread** is the highest minus the lowest mean wind of the models at the windiest daytime hour.
From five models on, the one farthest from the middle is left out (the strip still shows it).

| Spread | Agreement |
|---|---|
| up to 4 kn | high |
| up to 8 kn | medium |
| more | low |

Shown for the next two days, and on each day card and quick-view tile.
