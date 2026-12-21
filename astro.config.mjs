import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://matthewstanciu.com',
  output: 'static',
  integrations: [mdx(), react()],
  markdown: {
    processor: unified(),
    shikiConfig: {
      theme: 'github-light',
    },
  },
  vite: {
    resolve: {
      // Keep Astro’s transitive imports in the prerender bundle under pnpm.
      noExternal: ['cookie', 'zod'],
    },
  },
});
