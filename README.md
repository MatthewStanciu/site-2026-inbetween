# matthew!

An Astro site with MDX posts, notes, a short-form stream, and separate RSS feeds.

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

## Formatting

Run `pnpm format` to format the repo with Biome and convert straight single and
double quotes in copy to curly quotes. Run `pnpm format:check` to check without
writing changes.

The `copy/curly-quotes` rule in `scripts/copy-quotes.mjs` handles text in
Astro/HTML, JSX/TSX, and MDX bodies. It preserves MDX frontmatter, imports,
expressions, attributes, URLs, link titles, and code blocks/spans. Only copy
quotes are changed in MDX; Biome does not reformat those files.

Use `pnpm format:copy` for just copy quotes, or pass specific files:

```sh
pnpm format:copy src/content/writing/community-home.mdx
```

## Posts and notes

Create an `.mdx` file in `src/content/writing/`. Its filename becomes its URL, so
`my-post.mdx` is available at `/writing/my-post/`.

```yaml
---
title: "My post"
type: post
pubDate: 2026-12-20
description: "An optional summary."
draft: true
---
```

`title` and `pubDate` are required. `type` is `post` (the default) or `note`.
Use `type: note` for journal entries, unfinished ideas, and shorter writing.
Change it to `post` when ready; the URL and RSS identity stay the same.
`description`, `updatedDate`, and `draft` are optional.
Drafts appear in the development server with a draft label and noindex
metadata. They are excluded from production routes, the homepage and writing post
lists, and RSS. Remove `draft: true` or set it to `false` to publish on the next deploy.

When changing the slug of a published post, set `rssGuid` to its original RSS
identifier (normally its original full URL) and keep it unchanged afterward.
This preserves its identity for feed readers while its link uses the new URL.

`community-home.mdx` is the first note, imported from the July 28, 2026 journal
entry, with a new introduction separated from the older text by a context divider.

Import components directly into MDX. Add `client:visible` or `client:load` when a
component needs browser interactivity.

```mdx
import Counter from '../../components/examples/Counter';

<Counter client:visible />
```

### Dividers

Markdown `---` and `<Hr />` use the centered, half-width green divider.
Use `<Hr variant="context" />` between a new introduction and older writing;
it is full-width with a thin, 1px line in the date’s gray-green.

```mdx
import Hr from '../../components/Hr.astro';

Some context written today.

<Hr variant="context" />

The original writing follows.
```

## Addendums

An addendum is an MDX post with a `parent` pointing to another post’s ID.

```yaml
---
title: "A follow-up"
pubDate: 2026-12-26
parent: my-post
draft: true
---
```

The homepage and writing index nest addendums under their parent with a `↳`
arrow and smaller type. Addendums are ordered oldest first under each parent.
These lists automatically prefix the title with “Addendum: ”. Leave that prefix
out of the post’s title so its page and sharing image use the title alone.
Their pages link to all writing and to the parent. Each has its own URL, date,
sharing image, and RSS entry once published. Sharing images show the parent title
above the larger addendum title with a `↳` arrow, in either image layout.
Drafts and addendums of draft
parents stay out of production. Missing parents and circular relationships
produce a content error.

The homepage’s writing section at `/#writing` shows the newest parent
post with all its addendums, followed by links to “all writing / stream”.
Those navigation links use 1.0625rem (17px) on every page. In the stacked mobile
layout, the portrait fills the viewport width and reaches the bottom edge;
the bio and writing text keep their existing gutters and maximum width.
The writing index at `/writing/` has a “writing” heading and a “show notes” checkbox.
The checkbox is enabled by default, mixing notes into the list by publication
date while keeping addendums attached to their parent. Entries gently
fade and slide in and out while existing posts move into place. Reduced-motion
preferences disable those animations. `?notes=0` hides notes and `?notes=1` shows them,
and the legacy `/writing/notes/` URL opens that same combined view with notes enabled.
Note pages link back to “all writing” with notes enabled. Notes stay off the homepage
and have a “Note: ” prefix in the combined list. Links throughout the site are
underlined, including the “Note:” and “Addendum:” prefixes, active navigation,
and stream timestamps.
Each prefix and title remain part of the same link.
The other navigation link is “stream”
at `/stream/`. RSS includes both posts and notes and is
`/rss.xml`. The homepage has no visible RSS link. RSS sits in the right-aligned
controls beside the index navigation. On the writing index it appears alongside
“show notes”; the stream index links to its separate `/stream/rss.xml` feed.
Posts have their own title,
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

Sharing metadata uses the current Vercel deployment hostname for previews, the
production site URL for production, and the local origin during development.
Canonical links always use the production site URL. This lets preview links
share the images generated by that preview before the posts are in production.

## Stream

The homepage links to `/stream/`, a separate feed that displays each entry in full,
newest first. Entries have a small gray timestamp above the text and are separated
by whitespace. Each entry links to its permalink at `/stream/<timestamp>/`;
links and interactive content inside an entry keep their own behavior.
Individual entry pages show a plain date/time heading and content, without feed
dividers or a stream title. Feed text and individual entries both use the site’s
body size; individual entries use the blog’s line height. Timestamps use `8:13 PM · Jan 1, 2027` in Eastern time
(`America/Indianapolis`).
There are no comments or engagement counts. Stream entries have their own tab
and stay out of the posts/notes lists and `/rss.xml`; their RSS feed is `/stream/rss.xml`.
Legacy `/log/` URLs redirect to `/stream/`, including entry permalinks and RSS.

Create an `.mdx` file in `src/content/stream/`, named with its creation timestamp
in Unix seconds, such as `1798855832.mdx`. `Math.floor(Date.now() / 1000)` gives
the current timestamp in seconds. No title is needed.

```yaml
---
pubDate: 2027-01-01T21:10:00-05:00
---
A small thought that doesn’t need a whole post.
```

Use a full timestamp with a timezone offset for `pubDate` to record the time of an entry.
The numeric filename becomes the permalink, so keep it stable after publishing.
Every stream file is an entry and appears in the feed and RSS on deployment.
An optional `rssGuid` preserves an existing RSS identity if a permalink changes.
The entry `1798870552.mdx` is a placeholder to edit or replace.

### Stream sharing previews

Stream entry pages expose their rendered text as `og:description`, with Matthew’s
name and the stream’s own branding. Text-only entries use `twitter:card: summary`
and the portrait touch icon; an attached image becomes the sharing image instead.
The browser title and on-page timestamp remain unchanged.

Each entry advertises an `application/activity+json` alternate at
`/users/matthew/statuses/<numeric-id>`, containing an ActivityStreams `Note`.
The author’s `Person` object is `/users/matthew.json`. A read-only
Mastodon-compatible status response at `/api/v1/statuses/<numeric-id>` supports
clients that use Mastodon’s preview format. These are static
preview representations. Preview IDs are derived from the original entry identity
and follow the same `rssGuid` convention when an entry is renamed.

Discord gets a [component embed](https://discord.com/developers/link-previews/component-embeds)
in the page’s head: Matthew’s linked name, the entry text, any attached images or
videos, and a small linked date. It has no avatar thumbnail or federated handle.
The payload stays within Discord’s 3,000-byte limit, omitting excess media and
then truncating long text as needed. There is no oEmbed override or Twitter mimic.
ActivityStreams and Open Graph remain available for Messages and other clients.

Vercel headers preserve the JSON content types for these static endpoints.
Development and preview deployments use their own hostname for discovery and media
URLs; canonical page links continue to use the production site.

The metadata follows Apple’s [social-post preview guidance](https://developer.apple.com/documentation/technotes/tn3156-create-rich-previews-for-messages#Enable-social-network-link-previews).
Test an entry’s public URL in Messages and Discord after deploying; the final
card layout and truncation are controlled by those apps and may be cached.

## Build and deploy

```sh
pnpm build
pnpm preview
```

The build runs Astro’s type checks and writes a static site to `dist/`. The
Vercel configuration uses the Astro preset and Node 24. No server adapter is
needed for this static site.
