---
description: >-
  Der Weg durch die Windfenster-Doku: von den Stationsseiten und der Windkarte bis zum eigenen Server
  und zur Arbeit am Code.
---

# Übersicht { #overview }

**Windfenster zeigt für jede Windstation, was sie gerade misst, was die Wettermodelle für zehn Tage
vorhersagen und welches Modell dort am nächsten lag.** Es läuft als ein Docker-Container auf deinem
eigenen Server. Neu hier? Lies [Benutzen](../user-guide.md) oder [installiere es](../installation.md).
Die verlinkten Seiten sind auf Englisch.

![Die Windkarte von Windfenster: ein Tief westlich von Irland als Farbfeld mit bewegten Partikeln über Europa, die Modell-Chips ICON-D2, ICON global und ECMWF IFS und eine Spot-Karte für den Flughafen Karlsruhe/Baden-Baden mit den nächsten Stunden](../screenshot.png)

## Was es kann { #what-it-does }

<div class="grid cards" markdown>

- **[Vorhersage je Station](../user-guide.md#station-and-point-pages)**:
  zehn Tage auf einen Blick, dann jeder Tag Stunde für Stunde.
- **[Welches Modell trifft hier?](../forecasts.md#verification-and-ranking)**:
  jedes Modell wird mit den Messwerten der Station verglichen.
- **[Windkarte](../wind-map.md)**:
  ICON-D2, ICON global und ECMWF als eine animierte Karte, fünf Tage voraus.
- **[Messwerte und TAF](../measurements.md)**:
  Live-Wind und die Flughafen-Vorhersage in Klartext.
- **[Pegel](../measurements.md#water-gauges-pegelonline)**:
  Pegel deutscher Flüsse, mit geschätzter Strömung auf dem Rhein.
- **[Spots und Alarme](../accounts.md)**:
  die Windrichtungen deines Spots und dein Material; Push oder E-Mail, wenn es geht.

</div>

## Wo du anfängst { #where-to-start }

<div class="grid cards" markdown>

- **[Benutzen](../user-guide.md)**: die App kennenlernen.
- **[FAQ](../faq.md)**: kurze Antworten auf häufige Fragen.
- **[Installation](../installation.md)**: eine eigene Instanz betreiben.
- **[Konfiguration](../configuration.md)**: alle Einstellungen.
- **[Admin-Seite](../admin.md)**: Aufgaben, Limits, Konten und Sicherung.
- **[Datenquellen](../data-sources.md)**: woher die Daten kommen und unter welcher Lizenz.

</div>

Wenn du verstehen willst, wie es funktioniert, oder es ändern möchtest:

<div class="grid cards" markdown>

- **[Architektur](../architecture.md)**: wie die Teile zusammenspielen.
- **[Vorhersagen und Modelle](../forecasts.md)**: Modelle, Mix und Rangliste.
- **[Messwerte, TAF und Pegel](../measurements.md)**: was gemessen wird und wie.
- **[Die Windkarte](../wind-map.md)**: von GRIB2 bis zu den Partikeln.
- **[Basiskarte und Relief](../basemap.md)**: wie der Server seine Karte selbst schneidet.
- **[Konten, Spots und Alarme](../accounts.md)**: Anmeldung und Regeln der Alarme.
- **[API](../api.md)**: die JSON-API der App.
- **[Entwicklung](../development.md)**: bauen, testen, veröffentlichen.

</div>

## In einem Absatz { #in-one-paragraph }

Ein Rust-Server ([axum](https://github.com/tokio-rs/axum), SQLite) holt Vorhersagen von
[Open-Meteo](https://open-meteo.com/), Messwerte von aviationweather.gov und vom
[DWD](https://opendata.dwd.de/), Pegel von PEGELONLINE und Modellfelder von DWD und ECMWF. Eine
React-App im selben Binary zeigt sie an, die Karte mit WebGL2 auf [MapLibre](https://maplibre.org/).
Kein Kartendienst, kein API-Key, kein Tracking.
