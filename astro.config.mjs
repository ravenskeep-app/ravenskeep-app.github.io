// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { FAVICON, LINKS, SITE_DESCRIPTION, SITE_TITLE } from './src/lib/site.ts';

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
      components: {
        Head: './src/components/starlight/Head.astro',
        Footer: './src/components/starlight/Footer.astro',
        ThemeProvider: './src/components/starlight/Empty.astro',
        ThemeSelect: './src/components/starlight/Empty.astro',
      },
    }),
  ],
});
