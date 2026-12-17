/** Facts about the site that both the landing page and the Starlight pages use. */

export const SITE_TITLE = 'RavensKeep';

export const SITE_TAGLINE = 'A co-pilot for your tabletop RPG table';

export const SITE_DESCRIPTION =
  'RavensKeep listens to your tabletop game, at the table, on a Discord call or in a text chat. ' +
  'It suggests ideas in your character’s voice, answers questions about your campaign and writes the recap. For Windows.';

/** The icon in the browser tab, served from `public/`. */
export const FAVICON = '/favicon-32.png';

/** The browser's toolbar colour on phones: the page background, `--rk-bg`. */
export const THEME_COLOR = '#101317';

const RELEASES_REPO = 'https://github.com/ravenskeep-app/releases';

/** The site's own repository, where "Edit page" links lead. */
export const SITE_REPO = 'https://github.com/ravenskeep-app/ravenskeep-app.github.io';

/** Where the footer, the landing page and the guide link to. */
export const LINKS = {
  guide: '/guide/',
  download: '/guide/download/',
  changelog: '/changelog/',
  faq: '/faq/',
  privacy: '/privacy/',
  aiProviders: '/guide/ai-providers/',
  feedback: '/feedback/',
  github: RELEASES_REPO,
  releases: `${RELEASES_REPO}/releases`,
  latestRelease: `${RELEASES_REPO}/releases/latest`,
  /** Where bug reports and ideas go, as the app's own Report a problem on GitHub does. */
  issues: `${RELEASES_REPO}/issues`,
  newIssue: `${RELEASES_REPO}/issues/new`,
} as const;
