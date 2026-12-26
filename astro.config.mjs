import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import { remarkCallouts } from './src/lib/remark-callouts.mjs';

// The canonical origin of the site. Override with SITE_URL when moving to a
// custom domain (see README), for example SITE_URL=https://raushan.dev.
const site = process.env.SITE_URL || 'https://code-raushan.github.io';

export default defineConfig({
  site,
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404'),
    }),
  ],
  markdown: {
    processor: unified({
      remarkPlugins: [remarkCallouts],
    }),
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      defaultColor: false,
      wrap: false,
    },
  },
});
