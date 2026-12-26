# matthew!

An Astro site with MDX posts, React components, syntax highlighting, and RSS.

## Development

Use Node.js 24 and pnpm 10. The `engines.node` field in `package.json` selects
Node 24 on Vercel. The `.nvmrc` provides the same major version for local development.

```sh
nvm install
nvm use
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

Each post generates a PNG sharing image at `/og/<post-id>.png`, with its title
and publication date in ABC Prophet over a dimmed photo, with a “matthew!”
signature. The background photo is `public/og-background.jpg`. Images are
available in the development server and prerendered during production builds.
Draft images follow the same visibility rules as draft posts. The homepage keeps
its portrait sharing image.

The dimmed-photo design is the default when a post has no `og` frontmatter.
To use the pale background and portrait on the right, add the following.

```yaml
og:
  layout: portrait
```

This uses `public/og-image.jpg` as the portrait. To choose a different portrait
for that post, put an image in `public/` and specify its site-relative path.
JPEG and PNG files work well.

```yaml
og:
  layout: portrait
  portrait: /posts/my-post/portrait.jpg
```

Use `og.layout: photo` to select the default design explicitly. Both designs
include the title, publication date, and “matthew!” signature.

## Build and deploy

```sh
pnpm build
pnpm preview
```

The build runs Astro’s type checks and writes a static site to `dist/`. The
Vercel configuration uses the Astro preset and Node 24. No server adapter is
needed for this static site.
