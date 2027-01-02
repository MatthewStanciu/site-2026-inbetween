import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';
import rehypeNewTabLinks from './src/plugins/rehype-new-tab-links.mjs';

export default defineConfig({
  site: 'https://matthewstanciu.com',
  output: 'static',
  adapter: vercel(),
  redirects: {
    '/stream/2027-01-01-hello': '/stream/1798855832/',
    '/log/2027-01-01-hello': '/stream/1798855832/',
    '/writing/how-to-remove-negativity-from-social-feeds':
      '/writing/how-to-remove-all-negativity-from-your-social-feeds/',
    '/log': '/stream/',
    '/log/[...id]': '/stream/[...id]',
  },
  build: { redirects: false },
  devToolbar: { enabled: false },
  integrations: [mdx(), react()],
  markdown: {
    processor: unified({ rehypePlugins: [rehypeNewTabLinks] }),
    shikiConfig: {
      theme: 'github-light',
    },
  },
  vite: {
    optimizeDeps: {
      // The OG renderer loads a native Node binary, which cannot be pre-bundled.
      exclude: ['@resvg/resvg-js'],
    },
    resolve: {
      // Keep Astro’s transitive imports in the prerender bundle under pnpm.
      noExternal: ['cookie', 'zod'],
    },
  },
});
