---
description: How to read Windfenster's station pages, the ten-day wind forecast, the model chips, the wind map, spots, gear and alarms.
---

# User guide

See what the wind does now and what it will do at a **station** (an airport with METAR reports or a
DWD wind station), at a **point** (any place on earth) or on the **wind map**.

- **Language** German or English (footer), **light or dark** mode (the system's, or the sun and
  moon button).
- **Unit** kn, m/s or km/h: the switch beside the ten days' colour scale, kept in the browser.
- **Spots and gear** work without an account and stay in the browser. An account puts them on every
  device and adds alarms.

## Finding a place

Search in the header, or press **Ctrl K** / **⌘K**:

- stations by name, code (EDSB, LGRP) or town;
- places by name;
- coordinates such as `48.78, 8.08`.

A station opens its page, a place its point page. On the map, the result flies there and opens the
spot card.

**Near me** on the start page lists the stations within 150 km that measure now, nearest first, and
links to the forecast for your position. Your browser asks first. Distances are worked out on your
device; only the forecast link sends the place, rounded to 0.01° (about 1 km).

## Station and point pages

![A station page in Windfenster: Karlsruhe Baden-Baden Airport with the model chips, the live METAR (16 kn from SW, gusts 25), the water level of the Rhine at Iffezheim, the models' agreement and the TAF in plain words](screenshot-station.png)

The first sentence says **when it blows here**: the best window of the next three days, its
strongest wind, the gusts and whether the models agree. What counts:

- on a saved spot: daylight hours from its wind directions that fit your gear (without gear:
  from 12 kn);
- elsewhere: daylight hours from 12 kn.

If no hour counts, it names the strongest wind there is.

Below it, from the top:

1. **Measured now**: the latest METAR or DWD value with a compass.
   - The arrow points where the wind blows to; the range is what a METAR says it varied in.
   - On a saved spot, a green arc shows the good directions and a line says whether the wind fits.
   - Fold open the airport forecast (TAF) in plain words, or the raw METAR group by group.
   - A point shows the nearest station's values, with name and distance, if it is within 25 km.
2. **Do the models agree?** Their spread at the windiest daytime hour of the next two days.
3. **Model chips**: pick the model of the forecast ([more below](#models-compared-and-who-hits-here)).
   - First the regional high-resolution models (hour by hour), then the global ones (every 3 hours)
     and the **Mix**, a weighted mean of all.
   - The page opens with the model the [ranking](forecasts.md#verification-and-ranking) picks, or
     your spot's *Starting model*. A mark beside the model count says why the app chose (none for
     your *Starting model*).
   - *Models explained* says what each model is good for, and which to try first per area.
4. **The ten-day forecast**.
5. **Who hits here?** (stations): which model to believe.
6. **Measurements** (stations): mean wind, gusts and direction for the last 24 hours and the ten
   days before.
7. **Wind statistics** (stations): ten years per month, as a rose and the share of windy days.
8. **Water** (within 15 km of a gauge): level, flood state and, on the Rhine, the estimated
   current.
9. **Models compared · today**: each model's wind against what was measured so far.

### The ten days at a glance

![The forecast of Windfenster: the quick view with ten day tiles of three-hourly wind bars, gust ticks, main direction, model agreement and strongest wind; below it the day cards with wind bars, gusts, direction, TAF and the weather](screenshot-forecast.png)

One tile per day:

| On the tile | Means |
|---|---|
| Eight bars | The wind every 3 hours, higher and coloured by strength; paler at night |
| Tick above a bar | The **gust** |
| Arrow and compass point | **Main direction** of the day; strong hours count more |
| Dot and word | **Model agreement**: high, medium or low |
| Number | **Strongest wind** while the sun is up |

On a [saved spot](accounts.md#spots), hours that work are marked green and the tile turns green:
daylight, the spot's wind directions, and enough wind for your gear (12 kn without gear). Tap a
tile to jump to its day.

### The day cards

One card per day, in the place's local time:

- **Columns**: every 3 hours around the clock. With a regional model or the Mix, today and tomorrow
  are **hourly from 7 to 19**.
- **Trend** from day 8: the models compute coarser there.
- **Header**: the model and the models' agreement that day.
- Past hours are shaded and a line marks now. Measured wind is not in the cards, see *Measured now*
  and *Measurements*.

| Row | Shows |
|---|---|
| **Wind** | A bar with the number above |
| **Gusts** | Right under the wind |
| **TAF** | The airport forecast for coming hours: one value, or a span (`12–18`) if it changes at times. A dashed line runs as long as it holds; notes such as showers stand under the table |
| **Direction** | Where the wind comes from |
| **Your gear** | With gear entered: the piece that fits each hour |
| **Weather** | Sun, clouds or rain, temperature, rain in mm |

**On a phone**, a strip on top shows all ten days; tap one to open it. Today and tomorrow are open,
later days show strongest wind and main direction until you open them. Each hour is a row whose bar
is the wind and whose bottom line runs on to the gust.

![A day card in dark mode: Tuesday hour by hour with the wind bars from 22 to 28 kn, the gusts under them, the direction, the TAF row and the weather](screenshot-day-dark.png)

### The wind scale

Windfinder's colours, one step per 2 knots: violet in calm, blue, cyan, teal, green from 18 kn,
yellow from 26, orange from 30, red from 38, wine and magenta from 48.

<div class="wind-scale" markdown="0"><span style="background:#7900cc;color:#ffffff">0</span><span style="background:#5000cc;color:#ffffff">2</span><span style="background:#2800cc;color:#ffffff">4</span><span style="background:#0028cc;color:#ffffff">6</span><span style="background:#0050cc;color:#ffffff">8</span><span style="background:#0078cc;color:#ffffff">10</span><span style="background:#009fcc;color:#0b0f05">12</span><span style="background:#00b8c0;color:#0b0f05">14</span><span style="background:#1e9a75;color:#0b0f05">16</span><span style="background:#0eaa0e;color:#0b0f05">18</span><span style="background:#00b800;color:#0b0f05">20</span><span style="background:#00c800;color:#0b0f05">22</span><span style="background:#93cc4e;color:#0b0f05">24</span><span style="background:#cccb00;color:#0b0f05">26</span><span style="background:#ccb400;color:#0b0f05">28</span><span style="background:#cca000;color:#0b0f05">30</span><span style="background:#cc8c00;color:#0b0f05">32</span><span style="background:#cc7800;color:#0b0f05">34</span><span style="background:#bc6800;color:#0b0f05">36</span><span style="background:#b85000;color:#ffffff">38</span><span style="background:#b03b17;color:#ffffff">40</span><span style="background:#a02817;color:#ffffff">42</span><span style="background:#901417;color:#ffffff">44</span><span style="background:#880017;color:#ffffff">46</span><span style="background:#900028;color:#ffffff">48</span><span style="background:#a00050;color:#ffffff">50</span><span style="background:#cb0078;color:#ffffff">52</span></div>

The map uses the same colours, 30 % darker.

### Models compared, and who hits here

![The comparison chart of Windfenster: the wind of every model for today with the station's measurements as dots, and the ranking card, still empty here: it fills as soon as measurements and stored runs come together](screenshot-models.png)

- **The chart** draws every model's wind for today from 7 to 19, the measurements as dots.
- **Who hits here?** ranks the models by their mean error over the first day ahead, from the last
  30 days at this station. A point uses the ranking of a station within 5 km.
- **The model chips** show the same place (*#*) and error, paler while under 14 days are verified.
  From 14 days on, each group is ordered by it.

[How the ranking is made](forecasts.md#verification-and-ranking)

## Without reception

The app and the places opened last (their pages and your spot cards) stay on the device. If the
network fails or takes longer than eight seconds, they show their last state, with a line at the
top saying from when, and reload once you are back online.

The wind map and the search need the network. Signing out removes what was kept.

## The wind map

![The wind map with the gust layer: a storm west of Ireland in yellow, orange and red over the British Isles and France](screenshot-map-gusts.png)

| Control | What it does |
|---|---|
| Model pill | ICON-D2, ICON global and ECMWF IFS are drawn together, the finest on top. Pick one to draw it and the coarser ones |
| Wind / Gusts pill | Colours and particles show mean wind or gusts (key **G**) |
| Timeline | Drag the knob or tap a day. **Space** plays, **←/→** step an hour (with **Shift** a day), **N** is now. On a phone it is at the foot |
| Tap a place | Spot card with the model's wind, gusts and coming hours; tap an hour to go there. **Escape** closes it; on a phone, pull the sheet up or swipe it away |
| Mouse pointer | Shows the wind under it without a click |

On the map itself:

- **Stations**: measured wind as a coloured dot, closer in as a badge with an arrow. Zoomed out
  they are bundled, showing the strongest wind of the bundle. Their spot card adds the last
  measurement and a six-hour curve.
- **Water gauges** from zoom 8.5: blue normal, amber low, red high, grey without a fresh reading.
- **Town zoom**: from zoom 9.5 the colour field fades out and the particles take its colours.

**Share**: view, hour, layer and model are in the address. Copy it, or on a phone use the share
button on the spot card.

<div class="grid" markdown>

![Windfenster on a phone: a station page in dark mode with the live wind and the quick view](screenshot-phone-station.png)

![The wind map on a phone: the colour field with particles, the model chips at the top and the spot sheet with the coming hours](screenshot-phone-map.png)

</div>

With *reduce motion* set in the system, still arrows replace the particles.

## Spots, gear and alarms

- **Save a spot** with **Save as spot** (the star) on a station or point page. Set your own name,
  the wind directions that work there and the *Starting model* (automatic, the Mix or a model). The
  start page then lists your spots, with the wind measured now and the coming days, instead of the
  two example stations.
- **Enter your gear** under *My gear*: each kite, wing, sail and parawing with its wind range, or a
  template per kind and level. The forecast shows what fits each hour.
- **Set an alarm** per spot (the bell), signed in with a passkey or e-mail and password:
  - from how much wind, up to which gusts, optionally only when your gear fits;
  - from the forecast up to three days ahead, and/or when the station measures it;
  - by push and e-mail.

On the account page:

- add a passkey on each device you sign in with, and name it;
- remove one you no longer use (lost phone, password manager given up); the last way into the
  account stays;
- **Sign out on other devices** keeps only this one signed in.

Whoever runs the server decides who may sign up: everyone, only with an invitation link, or nobody
new. Details: [Accounts, spots and alarms](accounts.md).
