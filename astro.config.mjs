// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { FAVICON, LINKS, SITE_DESCRIPTION, SITE_REPO, SITE_TITLE } from './src/lib/site.ts';

// https://astro.build/config
export default defineConfig({
  site: 'https://ravenskeep.app',
  integrations: [
    starlight({
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      logo: { src: './src/assets/logo.png', alt: '' },
      favicon: FAVICON,
      social: [{ icon: 'github', label: 'GitHub', href: LINKS.github }],
      customCss: ['./src/styles/starlight.css'],
      editLink: { baseUrl: `${SITE_REPO}/edit/main/` },
      // The guide in the order of the app: install it, use its four tabs, then the settings
      // and reference pages. The info pages follow.
      sidebar: [
        { label: 'What RavensKeep does', slug: 'guide' },
        {
          label: 'Getting started',
          items: ['guide/download', 'guide/system-requirements', 'guide/setup-wizard'],
        },
        {
          label: 'Using RavensKeep',
          items: ['guide/session', 'guide/ask', 'guide/notes', 'guide/journal'],
        },
        'guide/ai-providers',
        'guide/your-data',
        'guide/keyboard-shortcuts',
        {
          label: 'More',
          items: ['faq', 'privacy', 'feedback', { label: 'Changelog', link: LINKS.changelog }],
        },
      ],
      components: {
        Head: './src/components/starlight/Head.astro',
        Footer: './src/components/starlight/Footer.astro',
        ThemeProvider: './src/components/starlight/Empty.astro',
        ThemeSelect: './src/components/starlight/Empty.astro',
      },
    }),
  ],
});
