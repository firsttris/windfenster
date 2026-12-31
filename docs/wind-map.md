---
description: How the animated wind map works - GRIB2 fields from the DWD and ECMWF as textures, three models blended in WebGL2, and moving particles.
---

# The wind map

The map draws the **models' own fields**, not Open-Meteo's point forecasts: the server turns the
weather services' GRIB2 files into textures, the browser paints them with WebGL2. Three models lie
on top of each other, the finest wherever it covers, blended without an edge.

```mermaid
flowchart LR
  subgraph Server
    D2[ICON-D2<br>DWD, GRIB2 bz2] --> DEC[decode U, V, gust]
    IG[ICON global<br>DWD, triangles] --> RG[regrid to 0.125°] --> DEC
    EC[ECMWF IFS<br>byte ranges] --> DEC
    DEC --> TEX["per hour: .png texture<br>.rgba texels, .json"]
  end
  subgraph Browser
    TEX --> FIELD[colour field<br>MapLibre custom layer]
    TEX --> PART[particles<br>own canvas]
    TEX --> READ[spot card, hover readout]
  end
```

## The models on the map

| Model | Grid | Area | Ahead | Runs | Per run |
|---|---|---|---|---|---|
| **ICON-D2** (DWD) | 2.2 km, regular 0.02° (1215 × 746) | Germany, the Alps, around | 48 h, hourly | every 3 h | ~150 MB download, ~230 MB on disk |
| **ICON global** (DWD) | 13 km, triangles, put on 0.125° (2880 × 1441) | world | 78 h hourly, to 120 h 3-hourly | 00 and 12 UTC | ~1.1 GB download, ~1.5 GB on disk |
| **ECMWF IFS** | 0.25° (1440 × 721) | world | 120 h, 3-hourly | 00, 06, 12, 18 UTC | ~115 MB download, ~220 MB on disk |

- Every 10 minutes the server fetches, per model (ICON global in a loop of its own),
  the hours of the newest run not yet on disk.
- An hour is taken once wind *and* gust are listed (the DWD writes one variable at a time), or
  without gust once a later hour's gust is listed.
- A bad file costs that hour, not the run; it is tried again in 10 minutes.
- The two newest runs per model are kept.
- `WF_MAP=false` turns the map off. `WF_ICON_GLOBAL=false` leaves the world to ECMWF and removes
  ICON global's runs at the next start.

### ICON-D2

From [DWD Open Data](https://opendata.dwd.de/): per hour one bz2-compressed GRIB2 file each for U
and V at 10 m and the gust (`vmax_10m`), on a regular grid, decoded with the
[grib](https://crates.io/crates/grib) crate (pure Rust).

### ECMWF IFS

From [ECMWF open data](https://www.ecmwf.int/en/forecasts/datasets/open-data). The server reads each
step's **index** and fetches only wind at 10 m and gusts (`10fg`) **by HTTP byte range** (about 2.8 MB
per step), decoding CCSDS with `rust-aec`. When ECMWF's portal answers HTTP 429 (from some addresses
for hours), the round goes on from the copy on Google Cloud
(`storage.googleapis.com/ecmwf-open-data`); the next round asks the portal first again.

### ICON global: from triangles to a grid

ICON global computes on an **icosahedral grid of 2,949,120 triangles**. Each point of a regular 0.125°
grid takes the triangle whose centre is nearest. That table is built once from the run's `CLAT` and
`CLON` files and kept as `{WF_DATA_DIR}/map/icon_global-grid.u32`; every hour after is a lookup.

A whole hour would be a 4 to 5 MB PNG, too much for a phone. The app asks for the **piece** around
what it shows: edges on whole 10°, at most 100° × 80°, a few hundred KB, cut from the texels and
cached in memory. Zoomed out further than a piece, ECMWF draws alone.

## From GRIB2 to a texture

Each model hour becomes three files under `{WF_DATA_DIR}/map/{model}/{run}/`:

| File | Holds |
|---|---|
| `{step}.png` | the texture: **red = U** (west→east), **green = V** (south→north), each scaled from its minimum to its maximum in knots; **blue = gust** from 0 to its maximum; **alpha = 0** where the model has no value. Row 0 is the northern edge. |
| `{step}.json` | `TextureMeta`: model, run, step, valid time, edges in degrees, size, ranges of U, V and gust, and the model's **domain** as a ring of points |
| `{step}.rgba` | the same texels uncompressed, to read one place over every hour quickly |

The encoding follows [mapbox/webgl-wind](https://github.com/mapbox/webgl-wind): a byte per component
is coarse (80 kn over 255 steps is about 0.3 kn) but plenty for the eye, and the PNG stays small. Hours
without gusts (ECMWF's first step) have `gustMax: null`; the gust layer then shows the wind, with a note.

### The API

The map's endpoints are listed in [API](api.md#the-wind-map).

## In the browser

The map is [MapLibre GL JS](https://maplibre.org/) with the [basemap](basemap.md) in an own style.
The wind is own WebGL2 code (`web/src/components/map/`).

### The colour field

A MapLibre **custom layer** under coastlines, water, roads and labels (`wind-field.ts`). Its fragment
shader, per pixel:

1. turns the pixel into longitude and latitude (Web Mercator);
2. reads U and V of each model at the hours before and after the time shown and blends them by the minutes;
3. blends the models: **ICON-D2** fades over the last 30–60 km to its edge into **ICON global**, which
   fades over the outer 4 % of its piece into **ECMWF**; each model ends with its last hour;
4. looks up the colour of speed or gust in a ramp texture: the
   [wind scale](user-guide.md#the-wind-scale), 30 % darker so particles and labels stand out;
5. fades out between zoom 9.5 and 11.5 (*town zoom*), where the map comes forward.

It draws only when the map moves or the hour changes. Textures wrap at 180° (`REPEAT`) and world copies
are drawn east and west, so the date line has no seam.

### The particles

The moving lines follow [mapbox/webgl-wind](https://github.com/mapbox/webgl-wind) (ISC), changed for a
map you pan and zoom. They have a **canvas of their own**, so the map does not redraw 60 times a second
(`particles.ts`, `particle-passes.ts`, `shaders.ts`):

```mermaid
flowchart LR
  S0[(positions<br>texture)] --> U[UPDATE<br>move along the wind]
  U --> S1[(new positions)]
  S1 --> D[DRAW<br>a quad from old<br>to new position]
  T0[(last frame)] --> F[FADE<br>a little fainter,<br>shifted with the map]
  F --> T1[(this frame)]
  D --> T1
  T1 --> C[copy to the screen]
```

- **Positions** are one texel per particle: its place **relative to the visible map** (0…1 from the top
  left), two bytes per axis (red and blue for x, green and alpha for y). So density is the same at every zoom.
- **UPDATE** moves each particle along the wind. Screen speed follows the *pace curve*
  `max(kn, 2.2·√kn)`, so light air still flows in long lines; below 1 kn it eases to a stop, so
  rounding never makes calm air drift. Particles that leave the view or the models' area, and a few at
  random, start anew (integer hash PCG, so no patterns).
- **Pan and zoom:** the shader gets the shift (`u_shift`) and moves particles and trails with the map.
  After a zoom out, or in the strip a pan uncovers, particles are moved in so the view stays evenly filled.
- **DRAW** paints a thin, soft-edged quad from old to new position; new or calm particles draw nothing.
  Lines are white over the colour field and take the wind scale's colours at town zoom.
- **FADE** redraws the last frame at 98 % (per frame at 60 fps, adjusted to the real frame time), which
  leaves the **trails**. At most about 60 steps a second: at 144 Hz rounding would halve the trails and
  double the GPU work. Without wind the canvas is cleared and the loop stops drawing.

**Count:** one particle per 480 CSS pixels², 1,500 to 16,000. A device averaging over 22 ms a frame
across 120 frames gets 30 % fewer, down to a third, and stays there.

### Moving in time

A timeline step of up to three hours **glides** over 320 ms; playing blends continuously between hours.

### Reading a place

The hover readout and spot card read the same texels in JavaScript (`lib/wind-map.ts`, `sampleWind`)
with the shader's mean of four neighbours, so the number matches the colour. The spot card's hours come
from `/api/map/series`.

On a phone the spot card is a sheet at the foot of the map, with the timeline in it:

- it opens as **one line** (name, model, wind, gusts, direction);
- pulled up (or tapped) it shows the hours, pulled up again the last measurement, its curve and the station link;
- pulled down it goes back a step, and from the one line it closes; another spot keeps the step.

A line above the sheet names the sources the licences require on the map (DWD, ECMWF with CC BY 4.0,
OpenStreetMap and Protomaps or Natural Earth, Mapterhorn with the relief); the rest is on the sources page.

### Precision

Every shader declares `precision highp` for floats, integers and samplers. Some drivers (Mesa on AMD
under ANGLE: Chrome and Brave on Linux) default textures to *lowp*, 16-bit floats, and then no particle
moves. `shaders.test.ts` checks every shader.

### Reduce motion

With *reduce motion* set in the system, a still grid of arrows replaces the particles.

## Testing the map

The browser tests run the shaders in Chromium on SwiftShader (a software GPU):

- the three-model blend against the readout under the pointer, wind and gusts;
- particles: spread after zoom and pan, trails moving with the map, pace curve, no specks;
- the colour field against the ramp;
- three scenes against approved pictures (`web/e2e/look.spec.ts-snapshots`).

See [Development](development.md#tests).
