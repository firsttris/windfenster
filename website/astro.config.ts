// docs/ as a website at https://firsttris.github.io/windfenster/; most of it comes from @speicherstadt/docs
// (Speicherstadt/bausteine). .github/workflows/docs.yml builds, checks and publishes it.
import { docsConfig } from '@speicherstadt/docs';
import { defineConfig } from 'astro/config';
import { footer } from './src/footer.ts';
import { nav } from './src/nav.ts';
import { DESCRIPTION, DOCKER_HUB, LANGUAGES, REPO, SITE, structuredData } from './src/site.ts';

export default defineConfig(
  docsConfig({
    site: SITE,
    title: 'Windfenster',
    description: DESCRIPTION,
    languages: LANGUAGES,
    // The water blue of the app's charts (web/src/styles.css); as text 5.9:1 on white, 9.8:1 on black
    accent: { light: '#0369a1', dark: '#38bdf8' },
    repo: REPO,
    nav,
    footer,
    files: ['*.png', 'assets/icon.svg'],
    pictures: ['screenshot*.png'],
    previewImage: 'screenshot.png',
    structuredData,
    starlight: {
      logo: { src: '../docs/assets/icon.svg' },
      customCss: ['./src/styles/start.css'],
      social: [
        { icon: 'github', label: 'Source code on GitHub', href: REPO },
        { icon: 'seti:docker', label: 'Image on Docker Hub', href: DOCKER_HUB },
      ],
    },
  }),
);
