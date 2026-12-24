---
description: Which weather models Windfenster uses, how it fetches their forecasts from Open-Meteo, how it verifies every model against the measured wind and builds its ranking, auto choice and weighted mix.
---

# Forecasts and models

A station or point page shows up to ten weather models side by side and opens with the one that
was closest to the measurements there. This page explains where the numbers come from and how
"closest" is decided.

## The models

| Model | By | Resolution | Ahead | Runs a day | Class |
|---|---|---|---|---|---|
| ICON-D2 | DWD | 2.2 km | 48 h | 8 | Superforecast (Germany and the Alps) |
| ICON-CH1 | MeteoSwiss | 1 km | 33 h | 8 | Superforecast (the Alps and around) |
| ICON-CH2 | MeteoSwiss | 2 km | 5 days | 4 | Superforecast (the Alps and around) |
| AROME | Météo-France | 1.5 km | 42 h | 8 | Superforecast (France and around) |
| HARMONIE | DMI | 2 km | 60 h | 8 | Superforecast (Europe) |
| ICON-2I | ItaliaMeteo | 2.2 km | 72 h | 2 | Superforecast (Italy and around: Lake Garda, Sardinia, Sicily, the Adriatic) |
| ECMWF IFS | ECMWF | 25 km | 15 days | 4 | Forecast (world) |
| UKMO Global | Met Office | 10 km | 7 days | 4 | Forecast (world) |
| ICON-EU | DWD | 7 km | 5 days | 8 | Forecast (Europe, the Mediterranean, North Africa) |
| GFS | NOAA | 13 km | 16 days | 4 | Forecast (world) |

A regional model shows only where its domain covers the place. ICON-EU is regional too, but at 7 km
no Superforecast model (those are 3 km or finer): it counts with the global ones and is the finest
model where the others stop, around the whole Mediterranean (Rhodes, Greece, Spain's south). Since
it ends after five days, Forecast never picks it to fill the ten; nor UKMO Global, which ends after
seven. `WF_MODELS` limits the list, or the switches on the [admin page](admin.md#forecasts) when the
variable is not set.

The app explains the models for riders on its page *Models explained* (`/models`, linked from the
model chips and the footer): which to look at first per area, what each is good for and what to
mind. Its numbers come from `GET /api/models`, its texts from `web/src/lib/model-guide.ts`.

## How forecasts are fetched

Requests go to [Open-Meteo](https://open-meteo.com/) only from the server, never from the
browser. A place (a station, or a point rounded to the 0.01° grid) is fetched **when someone opens
it, once per model run**: Open-Meteo's model metadata says when a new run is out, and a place is
asked again only then. Places opened within the last seven days are refreshed after every new
run; points nobody opened for two days are dropped. A model that answers a place without values (a
regional model's rectangle reaches past its domain) is asked there again a day later, not with
every run.

The free API allows about 10,000 calls a day (`WF_OPEN_METEO_DAILY_BUDGET`, 9,000 by default):
enough for a few hundred places people look at regularly. Opening new places may use two thirds
of it, at most 30 an hour and 100 a day per client; the rest stays for the refreshes
([limits](configuration.md#open-meteo-free-or-with-a-key)). The calls are counted per UTC day in
the database, so a restart does not reset them; the admin page shows the day and the last 14, and
changes the seven and two days, the budget and the limits without a restart.
`windfenster probe --lat … --lon …` prints what Open-Meteo returns for every model at a place.

## The ten days

The page builds the ten days from the selected model and fills what it does not reach from the
global one. A day the selected model has only in part comes whole from another: today and
tomorrow, with a fine model selected, first from the next fine one that has the whole day (ICON-CH1
reaches 33 hours, so tomorrow evening often comes from ICON-CH2 or ICON-D2), else from the global
one.

- **Today and tomorrow**: hourly from 7 to 19 when a fine regional model is selected (ICON-D2,
  ICON-CH1, ICON-CH2, ICON-2I, AROME, HARMONIE), every 3 hours with a global one or the mix.
- **Days 3 to 7**: every 3 hours around the clock, 8 columns.
- **Days 8 to 10**: the same columns, marked *Trend*.

The **quick view** takes the same days every 3 hours: the bars, the main direction over the
daytime (the mean of the wind vectors, so a strong hour counts more than a calm one and north
stays north across 360°), and the strongest daytime wind. Daytime is
while the sun is up at the place (`web/src/lib/sun.ts`, the formula the alarms use); where it does
not rise, the whole day counts.

## Verification and ranking

Every hour Windfenster compares, for each station with measurements, every stored forecast hour
with the measurement closest to it (within 20 minutes):

- the **mean wind**: absolute error and bias in kn;
- the **direction**: the angle between them, from 5 kn measured on;
- **"14 kn or more"**: whether both said so.

A run counts only for the hours after Windfenster fetched it, so a model that arrives late gains
nothing from hours that had passed. Errors are kept per station, model and UTC day, split by lead
time: 0–24, 24–48 and 48–72 hours after the run. The [TAF](measurements.md#taf) counts as a model
of its own, from its issue time.

```mermaid
flowchart LR
  F[stored forecasts<br>per run] --> P{pair each hour<br>with the nearest<br>measurement ±20 min}
  O[measurements] --> P
  P --> E[errors per station,<br>model, day, lead time]
  E --> R[ranking:<br>MAE of the first day,<br>last 30 days]
  E --> A[auto choice]
  E --> W[mix weights<br>1/MAE²]
```

- **Who hits here?**: the mean absolute error of the first day ahead over the last 30 days. The
  models with 14 days or more are compared **on the days they all have** (when those are 14 or
  more), so nobody comes first for having missed a stormy week. Under each entry stands which way
  it errs (from 1 kn on average) and how it does with 14 kn or more: the share of those hours it
  had forecast, and the share of its forecasts that were a false alarm (from ten such hours). A
  point takes the ranking of a station at most 5 km away. The model chips at the top of the page
  carry each model's place and error; once a model has 14 days, the chips of its group (regional,
  global with the mix) follow the ranking instead of the fixed order.
- **Auto choice**: from 14 days of data the page opens with the regional model of the lowest error
  for 0–24 h, and *Forecast* takes the global model of the lowest error for 48–72 h among those that
  reach the ten days. Before that a fixed order decides (ICON-D2, ICON-CH1, ICON-2I, AROME,
  ICON-CH2, HARMONIE, then ECMWF IFS, UKMO Global, ICON-EU, GFS; for the ten days ECMWF IFS, then
  GFS). A saved spot can name its own starting model instead (the spot's dialog, *Starting model*);
  where that model has no values, the auto choice holds.

## The Windfenster mix

Per hour the weighted mean of every model with a value there, each weighted by **1/MAE²** of that
model at the station for that lead time (all alike before 14 days). First each model is
**corrected** by its mean error there: one that says 2 kn too much on average at this station counts
with 2 kn less, wind and gusts alike, once it has 14 days for that lead time. Only the mix is
corrected; the models themselves are shown as they are. The direction is that of the
mean wind vector. The mix is computed when a page is served and verified like a model, as it stood
each time new runs came in. It opens the page only where it beat the best single model.

## Do the models agree?

The **spread** (highest minus lowest mean wind) of the models at the windiest daytime hour.
With five models or more the one farthest from the middle is left out, so that a single model that
stands alone does not make the others "disagree"; the strip still shows it.

| Spread | Agreement |
|---|---|
| up to 4 kn | high |
| up to 8 kn | medium |
| more | low |

The tile shows it for the next two days with every model on a strip; each day card and each
quick-view tile show it for their day.
