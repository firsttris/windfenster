/** What several files of the website need: address, repository, languages, descriptions. */

export const SITE = 'https://firsttris.github.io/windfenster';
export const REPO = 'https://github.com/firsttris/windfenster';
export const DOCKER_HUB = 'https://hub.docker.com/r/tristanteu/windfenster';
export const DESCRIPTION =
  'Open-source wind forecast and live wind map for kitesurfing, windsurfing and wing foiling: measured wind, ten weather models, model ranking per station, alarms. Self-hosted.';
const DESCRIPTION_DE =
  'Open-Source-Windvorhersage und Live-Windkarte zum Kitesurfen, Windsurfen und Wingfoilen: gemessener Wind, zehn Wettermodelle, Rangliste je Station und Alarme. Selbst gehostet.';
export const LANGUAGES = { en: 'English', de: 'Deutsch' };

const software = (lang: string, home: string, description: string) => ({
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Windfenster',
  url: home,
  description,
  applicationCategory: 'WeatherApplication',
  operatingSystem: 'Linux, Docker, Podman',
  inLanguage: lang,
  isAccessibleForFree: true,
  license: 'https://www.gnu.org/licenses/agpl-3.0.html',
  image: `${SITE}/screenshot.png`,
  downloadUrl: DOCKER_HUB,
  installUrl: `${SITE}/installation.html`,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
});

/** Search engines read the start page as a free application (schema.org) */
export const structuredData = {
  en: software('en', `${SITE}/`, DESCRIPTION),
  de: software('de', `${SITE}/de/`, DESCRIPTION_DE),
};
