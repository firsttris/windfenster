---
description: The open data behind Windfenster, its licences and the credit each source asks for.
---

# Data sources

> [!WARNING]
> Open-Meteo's free API is for non-commercial use only. Running Windfenster commercially needs
> your own [Open-Meteo subscription](https://open-meteo.com/en/pricing) or a self-hosted
> Open-Meteo instance (`OPEN_METEO_API_KEY`, `OPEN_METEO_BASE_URL`).

The app credits the sources itself: its page `/sources` (linked from the footer and the map) lists
each one with use, licence and credit.

| Source | Used for | Licence, credit |
|---|---|---|
| [Open-Meteo](https://open-meteo.com/) | point forecasts, place search | CC BY 4.0, "Weather data by Open-Meteo.com"; free API non-commercial |
| [DWD Open Data](https://opendata.dwd.de/) | wind stations (10-minute values), ICON-D2 and ICON global map fields, station archives for the statistics, ICON-D2 and ICON-EU forecasts (through Open-Meteo) | CC BY 4.0, "Datenbasis: Deutscher Wetterdienst, eigene Berechnungen" |
| [ECMWF open data](https://www.ecmwf.int/en/forecasts/datasets/open-data) | global wind fields (its Google Cloud copy when data.ecmwf.int is busy), ECMWF forecasts | CC BY 4.0, "© ECMWF" |
| [Météo-France](https://meteofrance.fr/) | AROME (through Open-Meteo) | [Licence Ouverte (Etalab)](https://donneespubliques.meteofrance.fr/?fond=dossier&id_dossier=1) |
| [DMI](https://www.dmi.dk/) | HARMONIE (through Open-Meteo) | CC BY 4.0 |
| [ItaliaMeteo-ARPAE](https://www.agenziaitaliameteo.it/) | ICON-2I (through Open-Meteo) | CC BY 4.0 |
| [MeteoSwiss](https://www.meteoswiss.admin.ch/) | ICON-CH1, ICON-CH2 (through Open-Meteo) | CC BY 4.0 |
| [Met Office](https://www.metoffice.gov.uk/) | UKMO Global (through Open-Meteo) | CC BY-SA 4.0 |
| [NOAA NCEP](https://www.weather.gov/ncep/) | GFS (through Open-Meteo) | public domain |
| [Aviation Weather Center](https://aviationweather.gov/) (NOAA) | METAR and TAF, which airports send them | public domain |
| [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/) | airports' past years for the statistics | public domain, "Iowa Environmental Mesonet of Iowa State University" |
| [PEGELONLINE](https://www.pegelonline.wsv.de/) | water levels, flow, flood states (credited on station and point pages too) | [terms of use](https://www.pegelonline.wsv.de/gast/nutzungsbedingungen), "Wasserstraßen- und Schifffahrtsverwaltung des Bundes (WSV)" |
| [OurAirports](https://ourairports.com/data/) | airport names and places | public domain |
| [GeoNames](https://www.geonames.org/) | places in the search (through Open-Meteo) | CC BY 4.0 |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) via [Protomaps](https://protomaps.com/) | detailed basemap | ODbL, "© OpenStreetMap contributors" |
| [Natural Earth](https://www.naturalearthdata.com/) | basemap without a detailed one | public domain |
| [Mapterhorn](https://mapterhorn.com/attribution) | relief | mostly CC BY, per survey; "© Mapterhorn" |
| [Noto Sans](https://github.com/protomaps/basemaps-assets) | map labels (glyphs from protomaps/basemaps-assets) | [OFL](https://github.com/firsttris/windfenster/blob/main/web/public/glyphs/OFL.txt) |
| [MapLibre GL JS](https://maplibre.org/), [Protomaps](https://protomaps.com/) | drawing the map, map tiles and style | BSD-3-Clause |
