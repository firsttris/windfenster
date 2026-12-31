---
title: Open-Source-Windvorhersage und Windkarte zum Kitesurfen, Windsurfen und Wingfoilen
description: >-
  Windfenster ist eine selbst gehostete Open-Source-Windvorhersage mit Live-Windkarte zum Kitesurfen,
  Windsurfen und Wingfoilen: gemessener Wind, zehn Wettermodelle und eine Modell-Rangliste je
  Station.
hide:
  - navigation
  - toc
---

<div class="showcase-hero" markdown>

<p class="showcase-kicker">Windvorhersage und Windkarte, selbst gehostet</p>

# Wissen, wann der Wind kommt. { #know-when-the-wind-comes }

<p class="showcase-claim">Gemessener Wind, zehn Wettermodelle und eine animierte Windkarte, für jede Windstation und jeden Spot der Erde; jede Station zeigt, welches Modell dort am nächsten an den Messwerten lag. Ein Docker-Container, keine Cloud, kein Tracking, kein API-Key.</p>

[Loslegen](../installation.md){ .md-button .md-button--primary } [Quellcode auf GitHub](https://github.com/firsttris/windfenster){ .md-button }

<p class="showcase-hinweis" markdown>Zum Kitesurfen, Windsurfen und Wingfoilen, Open Source. [Alle Seiten im Überblick](overview.md)</p>

</div>

<div class="showcase-shot showcase-shot--hero" markdown>
![Windkarte von Windfenster: ein Tief westlich von Irland als Farbfeld mit bewegten Windpartikeln über Europa, die Modelle ICON-D2, ICON global und ECMWF IFS und eine Spot-Karte mit den nächsten Stunden am Flughafen Karlsruhe/Baden-Baden](../screenshot-light.png#only-light){ width="1440" height="900" }
![Windkarte von Windfenster: ein Tief westlich von Irland als Farbfeld mit bewegten Windpartikeln über Europa, die Modelle ICON-D2, ICON global und ECMWF IFS und eine Spot-Karte mit den nächsten Stunden am Flughafen Karlsruhe/Baden-Baden](../screenshot.png#only-dark){ width="1440" height="900" }
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Stationsseite</span>

## Live-Wind, TAF und die zehn Tage { #live-wind-the-taf-and-the-ten-days }

Jeder METAR-Flughafen der Welt und jede Windstation des DWD, dazu jeder Punkt per Klick auf die Karte oder Suche: der Live-Wind (Flughäfen alle 10 Minuten, DWD-Stationen alle 30), die Flughafen-Vorhersage in Klartext, der Pegel des nahen Flusses und die zehn Tage auf einen Blick.

[Stations- und Punktseiten](../user-guide.md#station-and-point-pages)
</div>
<div class="showcase-shot" markdown>
![Stationsseite des Flughafens Karlsruhe/Baden-Baden: Modell-Chips, Live-Wind aus dem METAR mit 16 Knoten und Böen, der Pegel des Rheins, Einigkeit der Modelle und die Flughafen-Vorhersage (TAF) in Klartext](../screenshot-station.png#only-light){ width="1440" height="900" loading="lazy" }
![Stationsseite des Flughafens Karlsruhe/Baden-Baden: Modell-Chips, Live-Wind aus dem METAR mit 16 Knoten und Böen, der Pegel des Rheins, Einigkeit der Modelle und die Flughafen-Vorhersage (TAF) in Klartext](../screenshot-station-dark.png#only-dark){ width="1440" height="900" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Vorhersage</span>

## Hält die Vorhersage von heute? { #is-todays-forecast-holding }

Windbalken im Drei-Stunden-Takt für zehn Tage, darunter jeder Tag als Karte: Wind und Böen, Richtung und Wetter, heute und morgen Stunde für Stunde, mit dem TAF in derselben Tabelle.

[Stations- und Punktseiten](../user-guide.md#station-and-point-pages)
</div>
<div class="showcase-shot" markdown>
![Zehn-Tage-Windvorhersage: Schnellansicht mit Windbalken im Drei-Stunden-Takt je Tag und Tageskarten mit Wind, Böen, Richtung, TAF und Wetter](../screenshot-forecast.png#only-light){ width="1440" height="1400" loading="lazy" }
![Zehn-Tage-Windvorhersage: Schnellansicht mit Windbalken im Drei-Stunden-Takt je Tag und Tageskarten mit Wind, Böen, Richtung, TAF und Wetter](../screenshot-forecast-dark.png#only-dark){ width="1440" height="1400" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Wer trifft hier?</span>

## Wissen, welchem Modell du trauen kannst { #know-which-model-to-trust }

Jede Stunde wird jedes Modell mit den Messwerten der Station verglichen und nach den letzten 30 Tagen eingeordnet. Die Stationsseite öffnet mit dem Modell, das dort am nächsten lag; der Windfenster-Mix gewichtet die Modelle danach.

[Prüfung und Rangliste](../forecasts.md#verification-and-ranking)
</div>
<div class="showcase-shot showcase-shot--ganz" markdown>
![Wettermodelle im Vergleich mit dem gemessenen Wind der Station und die Karte mit der Modell-Rangliste](../screenshot-models.png#only-light){ width="1313" height="371" loading="lazy" }
![Wettermodelle im Vergleich mit dem gemessenen Wind der Station und die Karte mit der Modell-Rangliste](../screenshot-models-dark.png#only-dark){ width="1313" height="371" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Windkarte</span>

## Fein, wo es zählt, weltweit { #fine-where-it-matters-worldwide }

ICON-D2 mit 2,2 km geht ohne Kante in ICON global und ECMWF über, fünf Tage voraus. WebGL-Partikel, die sich mit der Karte bewegen, Wind oder Böen in der Farbskala von Windfinder und die Stationen mit ihrem Live-Wind.

[Die Windkarte](../wind-map.md)
</div>
<div class="showcase-shot" markdown>
![Windkarte mit Böen: ein Sturm über den Britischen Inseln in Gelb, Orange und Rot mit bewegten Partikeln](../screenshot-map-gusts-light.png#only-light){ width="1440" height="900" loading="lazy" }
![Windkarte mit Böen: ein Sturm über den Britischen Inseln in Gelb, Orange und Rot mit bewegten Partikeln](../screenshot-map-gusts.png#only-dark){ width="1440" height="900" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Auf dem Handy</span>

## Am Strand, im Browser { #at-the-beach-in-the-browser }

Die Karte mit dem auf eine Zeile eingeklappten Spot und der Zeitleiste, die zehn Tage als Streifen. Als App installierbar, mit Alarmen per Push.

[Benutzen](../user-guide.md)
</div>
<div class="showcase-shot showcase-shot--ganz showcase-shot--telefon" markdown>
![Die Windkarte auf dem Handy mit dem auf eine Zeile eingeklappten Spot und der Zeitleiste](../screenshot-phone-map-light.png#only-light){ width="390" height="844" loading="lazy" }
![Die Windkarte auf dem Handy mit dem auf eine Zeile eingeklappten Spot und der Zeitleiste](../screenshot-phone-map.png#only-dark){ width="390" height="844" loading="lazy" }
</div>
</div>

<div class="showcase-center" markdown>

<span class="showcase-kicker">Mehr</span>

## Rund um die Vorhersage { #around-the-forecast }

</div>

<div class="showcase-cards showcase-cards--sechs" markdown>
<div markdown>
**Spots, Material und Alarme**

Aus den Windrichtungen deines Spots und deinen Kites und Wings wird ein Fenster in der Vorhersage, mit Push oder E-Mail, wenn es kommt. [Alarme](../accounts.md#alarms)
</div>
<div markdown>
**Messwerte und TAF**

Das rohe METAR übersetzt, der TAF in Klartext, die letzten zehn Tage. [Messwerte](../measurements.md)
</div>
<div markdown>
**Zehn Jahre Statistik**

Windrose und Windtage je Monat für jede Station. [Windstatistik](../measurements.md#wind-statistics)
</div>
<div markdown>
**Pegel**

Wasserstände von PEGELONLINE und die geschätzte Strömung auf dem Rhein. [Pegel](../measurements.md#water-gauges-pegelonline)
</div>
<div markdown>
**Verwaltung**

Hintergrundaufgaben, Datenquellen, das Open-Meteo-Kontingent und der Speicherplatz auf einer Seite. [Verwaltung](../admin.md)
</div>
<div markdown>
**API**

Die JSON-API, die die App selbst benutzt. [API](../api.md)
</div>
</div>

<div class="showcase-center" markdown>

## Und warum Windfenster? { #and-why-windfenster }

<p class="showcase-claim">Drei Apps vor jeder Session sind zwei zu viel.</p>

</div>

<div class="showcase-cards showcase-cards--sechs" markdown>
<div markdown>
**Zehn Modelle**

ICON-D2, ICON-CH1, ICON-CH2, ICON-2I, AROME, HARMONIE, ICON-EU, ECMWF, UKMO und GFS.
[Vorhersagen](../forecasts.md)
</div>
<div markdown>
**Dein eigener Server**

Ein Container für amd64 und arm64, auf Server, NAS oder Raspberry Pi 4/5. [Installation](../installation.md)
</div>
<div markdown>
**Kein Kartendienst, kein Key**

Der Server schneidet Basiskarte und Relief selbst aus OpenStreetMap und Mapterhorn. [Basiskarte](../basemap.md)
</div>
<div markdown>
**Offene Daten**

Open-Meteo, DWD, ECMWF, METAR, PEGELONLINE, jeweils mit Lizenz. [Datenquellen](../data-sources.md)
</div>
<div markdown>
**Passkeys**

Oder E-Mail und Passwort; Knoten, m/s oder km/h, Deutsch und Englisch, hell und dunkel.
</div>
<div markdown>
**Open Source**

AGPL-3.0; Issues und Pull Requests sind willkommen. [Entwicklung](../development.md)
</div>
</div>

<div class="showcase-hero" markdown>

## Dein Spot. <span class="showcase-akzent">Dein Server.</span> { #your-spot-your-server }

<p class="showcase-claim">Ein Container mit Docker Compose; dann Port 8080 öffnen und registrieren:</p>

```bash
mkdir windfenster && cd windfenster
curl -O https://raw.githubusercontent.com/firsttris/windfenster/main/compose.yaml
docker compose up -d
```

[Installieren](../installation.md){ .md-button .md-button--primary } [Quellcode auf GitHub](https://github.com/firsttris/windfenster){ .md-button }

</div>
