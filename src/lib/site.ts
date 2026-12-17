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
const README = `${RELEASES_REPO}#`;

/**
 * Where the footer and the landing page link to. The guide pages arrive with #2; until then
 * these point at the matching sections of the releases README.
 */
export const LINKS = {
  guide: `${README}getting-started`,
  changelog: `${RELEASES_REPO}/releases`,
  faq: `${README}readme`,
  privacy: `${README}privacy`,
  aiProviders: `${README}ai-providers-and-cost`,
  feedback: `${README}updates-problems-and-feedback`,
  github: RELEASES_REPO,
  latestRelease: `${RELEASES_REPO}/releases/latest`,
} as const;
