import type { Footer } from '@speicherstadt/docs';
import { DOCKER_HUB, REPO } from './site.ts';

export const footer: Footer = {
  claim: {
    en: 'Wind forecast and wind map, self-hosted.',
    de: 'Windvorhersage und Windkarte, selbst gehostet.',
  },
  columns: [
    {
      title: { en: 'Project', de: 'Projekt' },
      links: [
        { label: { en: 'Source code on GitHub', de: 'Quellcode auf GitHub' }, href: REPO },
        { label: { en: 'Image on Docker Hub', de: 'Image auf Docker Hub' }, href: DOCKER_HUB },
      ],
    },
  ],
  legal: {
    text: {
      en: 'License AGPL-3.0 · © Tristan Teufel and contributors',
      de: 'Lizenz AGPL-3.0 · © Tristan Teufel und Mitwirkende',
    },
    links: [],
    note: {
      en: 'Windfenster is not affiliated with Windfinder, Windy, Open-Meteo or any weather service.',
      de: 'Windfenster steht in keiner Verbindung zu Windfinder, Windy, Open-Meteo oder einem Wetterdienst.',
    },
  },
};
