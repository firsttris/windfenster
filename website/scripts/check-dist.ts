/**
 * Checks the built website; what is checked is in @speicherstadt/docs/check: links and anchors, the data for search
 * engines, a preview picture on every page, Markdown left as text, no fonts from elsewhere. Here are the rules only
 * Windfenster has.
 */
import { join } from 'node:path';
import { runCheck } from '@speicherstadt/docs/check';
import { LANGUAGES, SITE } from '../src/site.ts';

await runCheck(join(import.meta.dirname, '../dist'), {
  site: SITE,
  languages: Object.keys(LANGUAGES),
  required: [
    // The start page is the product page, and search engines read it as an application
    ['index.html', `class="showcase-hero"`],
    ['index.html', 'application/ld+json'],
    ['de/index.html', `class="showcase-hero"`],
    ['de/index.html', 'application/ld+json'],
    ['overview.html', `hreflang="de" href="${SITE}/de/overview.html"`],
  ],
});
