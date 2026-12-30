import type { Nav } from '@speicherstadt/docs';

/**
 * The sidebar: file without .md, then its English and German name, also the title of a page without its own `title:`.
 * A new page in docs/ is added here.
 */
export const nav: Nav = [
  ['index', 'Start', 'Start'],
  ['overview', 'Overview', 'Übersicht'],
  ['user-guide', 'User guide', 'Benutzen'],
  ['installation', 'Installation', 'Installation'],
  ['configuration', 'Configuration', 'Konfiguration'],
  ['admin', 'The admin page', 'Admin-Seite'],
  {
    label: ['How it works', 'So funktioniert es'],
    items: [
      ['architecture', 'Architecture', 'Architektur'],
      ['forecasts', 'Forecasts and models', 'Vorhersagen und Modelle'],
      ['measurements', 'Measurements, TAF and gauges', 'Messwerte, TAF und Pegel'],
      ['wind-map', 'The wind map', 'Die Windkarte'],
      ['basemap', 'The basemap and relief', 'Basiskarte und Relief'],
      ['accounts', 'Accounts, spots and alarms', 'Konten, Spots und Alarme'],
    ],
  },
  ['api', 'API', 'API'],
  ['development', 'Development', 'Entwicklung'],
  ['data-sources', 'Data sources', 'Datenquellen'],
  ['faq', 'FAQ', 'FAQ'],
];
