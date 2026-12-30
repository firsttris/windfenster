---
description: How Windfenster cuts its own vector basemap from OpenStreetMap (Protomaps) and its relief from Mapterhorn, which zoom levels cost how much disk, and how to change them.
---

# The basemap and relief

The land, water, roads and names under the wind are **OpenStreetMap** vector tiles from
[Protomaps](https://protomaps.com/) in Windfenster's own style (light and dark, names in the viewer's
language); the hill shading comes from [Mapterhorn](https://mapterhorn.com/). The server cuts both
itself and serves every tile: no map service, no API key. OpenStreetMap is credited on the map.

## Three layers of detail

```mermaid
flowchart TB
  W["World to WF_BASEMAP_WORLD_ZOOM (7)<br>coasts, countries, towns"]
  R["Region to WF_BASEMAP_ZOOM (8)<br>Europe by default: main roads"]
  S["Spots to zoom 14, 20 km around<br>stations, opened places, tapped spots"]
  W --> R --> S
```

A **higher zoom is more detailed**: 0 is the world on one tile, 7–8 shows countries and main roads,
10–12 streets, forests and small lakes, 14 every path, building and slipway. Each level costs three to
four times the one before.

| Setting | Default | Covers | Size |
|---|---|---|---|
| `WF_BASEMAP_WORLD_ZOOM` | 7 (4–12) | the whole world | 6: 45 MB · 7: about 150 MB |
| `WF_BASEMAP_REGION` | `-25,27,45,72` (Europe) | the deeper region, `west,south,east,north`, or `none` | – |
| `WF_BASEMAP_ZOOM` | 8 (6–15) | the region | Europe 8: about 190 MB · 12: about 7 GB · the Upper Rhine to 15: about 210 MB |
| `WF_BASEMAP_SPOTS` | 60 (0: none) | detail areas kept | 2 to 17 MB each |
| `WF_TERRAIN_ZOOM` | 7 (0–12, 0: off) | relief, the whole world | 6: 278 MB · 7: 948 MB |

With disk to spare, raise the zooms, or `WF_TERRAIN_ZOOM` for finer relief.

## How it is made

With `WF_BASEMAP=auto` (the default) the server makes the files a minute after the start and checks daily:

| File in `{WF_DATA_DIR}/map/` | From | Renewed |
|---|---|---|
| `basemap.pmtiles` | byte ranges of Protomaps' newest daily build: world and region (defaults: 323 MB, about 13 minutes) | after 120 days or when settings change; `basemap.json` notes what it was made from |
| `basemap-spots/{lat}_{lon}.pmtiles` | 20 km of detail to zoom 14, anywhere in the world | see below |
| `terrain.pmtiles` | Mapterhorn's planet archive (948 MB, about 7 minutes); elevation [sources](https://mapterhorn.com/attribution) | yearly, or when settings change |

**Detail spots** are cut around each tracked station (`WF_TRACKED_STATIONS`), each place opened in the
last week and each spot tapped on the map:

- spots snap to a 0.2° grid, so nearby places share one;
- two are made per minute, so a tapped spot has detail within a minute or two, without reloading;
- at most 60 are kept (about 600 MB). Tracked stations come first, then places opened most recently,
  then the latest taps (200 are remembered); unwanted spots go first.

**Serving:** tiles come from `/api/map/basemap/{z}/{x}/{y}`: from the spot that holds it, else the main
file, else scaled up from the deepest tile above. So the map has no seams or blanks, only coarser places.
Relief is served at `/api/map/terrain.pmtiles` and drawn as hillshade over the colour field, softer from
town zoom. Without the basemap the map shows [Natural Earth](https://www.naturalearthdata.com/)
(Europe finer).

**Your own file:** a `basemap.pmtiles` without a note next to it is never replaced. Cut one with the
[pmtiles CLI](https://docs.protomaps.com/pmtiles/cli) (Docker image `protomaps/go-pmtiles`), using a
recent build date (Protomaps keeps only the last days):

```bash
pmtiles extract https://build.protomaps.com/YYYYMMDD.pmtiles data/map/basemap.pmtiles \
  --bbox=-25,27,45,72 --maxzoom=12
```

`WF_BASEMAP=off` leaves the file to you. With `WF_BASEMAP=ask` (or "Ask" on the
[admin page](admin.md#map-and-basemap)) a due basemap or relief waits there until an admin says when.

## Changing the depth

Change the variable and restart. A minute later the server sees that the settings differ from the note
(`basemap.json`, `terrain.json`) and makes the file anew from the newest build. Then reload the map page.

- It **downloads the whole file again**, to `basemap.pmtiles.part`. **The old map stays in use** until
  the new one is complete, so you need disk room for both. Without enough room it does not start.
- A failed range (5xx, 429, cut connection) is retried up to nine times, waiting 1 s to a minute (about
  five minutes in all). If it still fails, the cut stops and tries again in an hour. A restart **starts over**.
- Memory stays flat however large the cut (50 million tiles in under 30 MB); the log says every five
  minutes how far it is and how long is left.
- Detail spots stay. From `WF_BASEMAP_ZOOM=14` none are made inside the region, and spot files the
  main file now covers as deep are removed.

## The whole world at full depth

When you ask for all of a source, the server downloads that file as it is instead of cutting tile by
tile (which would take days):

| Setting | Source file | Size | At 35 to 60 MB/s |
|---|---|---|---|
| `WF_BASEMAP_REGION=-180,-85.05,180,85.05` with `WF_BASEMAP_ZOOM=15` | Protomaps' daily build | about 139 GB | about 40 min |
| `WF_TERRAIN_ZOOM=12` | Mapterhorn's `planet.pmtiles` | about 356 GB | about 2.5 h |

With the world at zoom 15 in the main file no detail spots are made.

<details><summary>How the download survives failures</summary>

- Pieces of 512 MiB, one after the other, each a range request on its own connection, written into
  `basemap.pmtiles.part`.
- A request under 1 MB/s for 20 s is dropped and asked again from where it got (behind Cloudflare a
  long connection can stall after some 12 GB).
- Momentary failures (5xx, 429, cut or hung connection) are retried without end, waiting 5 to 60 s.
  After 30 minutes without a finished piece the round ends; the next one, an hour later, goes on.
- After a restart it continues with the missing pieces: `basemap.pmtiles.part.json` keeps source, ETag,
  length and pieces done, and the last MiB is compared again. If the source changed (other ETag, 200
  instead of 206, other bytes), it starts over. The build stays the same unless Protomaps deletes it.
- It checks the free room first (the log says needed and free), checks length and PMTiles header before
  swapping the file in, and logs progress, speed and time left every five minutes.

</details>

> [!TIP]
> Full detail where you ride costs little: `WF_BASEMAP_REGION=7.5,47.5,9.0,49.5` with
> `WF_BASEMAP_ZOOM=15` covers the Upper Rhine with every street and building in about 210 MB.
