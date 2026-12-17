/**
 * The app's screenshots, with their alt text. The files keep stable names so that generated
 * shots (ravenskeep-app/ravenskeep#721) can replace them in place.
 */
import type { ImageMetadata } from 'astro';
import ask from '../assets/screenshots/ask.png';
import entry from '../assets/screenshots/entry.png';
import journal from '../assets/screenshots/journal.png';
import session from '../assets/screenshots/session.png';
import settingsAi from '../assets/screenshots/settings-ai.png';
import wizard from '../assets/screenshots/wizard.png';

export interface Screenshot {
  src: ImageMetadata;
  alt: string;
}

export const SCREENSHOTS = {
  session: {
    src: session,
    alt: 'A live session: the transcript on the left, the Raven’s suggestions and the names it heard on the right',
  },
  ask: { src: ask, alt: 'Ask: an answer with entry names as links, and the sessions it drew from' },
  entry: { src: entry, alt: 'An NPC’s entry page in Notes, with the list of entries on the left' },
  journal: { src: journal, alt: 'The Journal: a session’s recap, with names linked to their entries' },
  settingsAi: { src: settingsAi, alt: 'Settings › AI: the provider, and a model for each job' },
  wizard: { src: wizard, alt: 'The setup wizard’s Audio step' },
} satisfies Record<string, Screenshot>;
