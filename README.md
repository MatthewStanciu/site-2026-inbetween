# matthew!

An Astro site with MDX posts, React components, syntax highlighting, and RSS.

## Development

Use pnpm 10. The project selects Node.js 24 through `.npmrc` so pnpm commands
run with a compatible runtime. An `.nvmrc` is also provided for nvm users.

```sh
pnpm install
pnpm dev
```

The homepage is `src/pages/index.astro`. Shared styles are in
`src/styles/global.css`, and files in `public/` are served from the site root.

## Writing posts

Create an `.mdx` file in `src/content/writing/`. Its filename becomes its URL, so
`my-post.mdx` is available at `/writing/my-post/`.

```yaml
---
title: "My post"
pubDate: 2026-12-20
description: "An optional summary."
draft: true
---
```

`title` and `pubDate` are required. `description`, `updatedDate`, and `draft` are
optional. Drafts appear in the development server with a draft label and noindex
metadata. They are excluded from production routes, the homepage and writing post
lists, and RSS. Remove `draft: true` or set it to `false` to publish on the next deploy.

`mdx-example.mdx` is an unpublished example with highlighted code, a table, an
image, and an interactive React component. Preview it at `/writing/mdx-example/`
while running `pnpm dev`.

Import components directly into MDX. Add `client:visible` or `client:load` when a
component needs browser interactivity.

```mdx
import Counter from '../../components/examples/Counter';

<Counter client:visible />
```

The homepage’s writing section at `/#writing` shows the three newest posts. The
`...more` link to `/writing` is commented out until there are four published posts.
The writing page remains available and lists every post, newest first. RSS is
`/rss.xml`. Posts have their own title,
canonical URL, and Open Graph metadata. Descriptions are included only when a
post supplies one. The homepage has no description metadata.

## Build and deploy

```sh
pnpm build
pnpm preview
```

The build runs Astro’s type checks and writes a static site to `dist/`. The
Vercel configuration uses the Astro preset and Node 24. No server adapter is
needed for this static site.
