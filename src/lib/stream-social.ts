import { createHash } from 'node:crypto';
import { render, type CollectionEntry } from 'astro:content';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import mdxRenderer from '@astrojs/mdx/server.js';
import reactRenderer from '@astrojs/react/server.js';
import { fromHtml } from 'hast-util-from-html';
import { toHtml } from 'hast-util-to-html';
import { toText } from 'hast-util-to-text';
import { getStreamEntries } from './stream';

type Entry = CollectionEntry<'stream'>;
type HtmlTree = ReturnType<typeof fromHtml>;
type HtmlElement = Extract<HtmlTree['children'][number], { type: 'element' }>;
type Media = {
  type: 'image' | 'video' | 'audio';
  url: string;
  previewUrl: string | null;
  description: string | null;
  mediaType?: string;
  width?: number;
  height?: number;
};

export const STREAM_AUTHOR = 'Matthew Stanciu';
export const STREAM_SITE_NAME = 'matthew! — stream';

// Numeric IDs let clients use the Mastodon-shaped discovery URL. The RSS
// identity keeps them stable when an existing entry's slug changes.
export function getStreamSocialId(entry: Entry) {
  const originalPath = entry.data.rssGuid ? new URL(entry.data.rssGuid).pathname : undefined;
  const identity =
    originalPath && /^\/(stream|log)\//.test(originalPath)
      ? originalPath.replace(/^\/(stream|log)\//, '').replace(/\/$/, '')
      : (entry.data.rssGuid ?? entry.id);
  const hash = createHash('sha256').update(identity).digest().readBigUInt64BE();
  return (hash & 0x7fffffffffffffffn || 1n).toString();
}

export async function getStreamSocialPaths() {
  const entries = await getStreamEntries();
  const ids = new Set<string>();
  return entries.map((entry) => {
    const id = getStreamSocialId(entry);
    if (ids.has(id)) throw new Error(`Duplicate stream preview identity for "${entry.id}".`);
    ids.add(id);
    return { params: { id }, props: { entry } };
  });
}

const allowedTags = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'a',
  'blockquote',
  'code',
  'pre',
  'ul',
  'ol',
  'li',
  'img',
  'video',
  'audio',
  'source',
  'h1',
  'h2',
  'h3',
  'h4',
  'hr',
]);
const omittedTags = new Set(['script', 'style', 'noscript', 'template']);

function cleanHtml(parent: HtmlTree | HtmlElement, base: string) {
  const children: HtmlElement['children'] = [];
  for (const node of parent.children) {
    if (node.type === 'comment' || node.type === 'doctype') continue;
    if (node.type === 'element') {
      if (omittedTags.has(node.tagName)) continue;
      cleanHtml(node, base);
      if (!allowedTags.has(node.tagName)) {
        children.push(...node.children);
        continue;
      }
      const properties: HtmlElement['properties'] = {};
      for (const name of ['href', 'src', 'poster', 'alt', 'width', 'height', 'type']) {
        const value = node.properties[name];
        if (value === undefined || value === null) continue;
        if (['href', 'src', 'poster'].includes(name)) {
          try {
            const url = new URL(String(value), base);
            if (
              ['https:', 'http:'].includes(url.protocol) ||
              (name === 'href' && url.protocol === 'mailto:')
            ) {
              properties[name] = url.href;
            }
          } catch {
            /* Ignore malformed links in the preview. */
          }
        } else if (name === 'width' || name === 'height') {
          const size = Number(value);
          if (Number.isFinite(size) && size > 0) properties[name] = size;
        } else properties[name] = String(value);
      }
      node.properties = properties;
    }
    children.push(node);
  }
  parent.children = children;
}

function findMedia(parent: HtmlTree | HtmlElement): Media[] {
  const media: Media[] = [];
  for (const node of parent.children) {
    if (node.type !== 'element') continue;
    if (['img', 'video', 'audio'].includes(node.tagName)) {
      const source = node.children.find(
        (child) => child.type === 'element' && child.tagName === 'source',
      ) as HtmlElement | undefined;
      const url = node.properties.src ?? source?.properties.src;
      if (typeof url === 'string') {
        const type = node.tagName === 'img' ? 'image' : (node.tagName as 'video' | 'audio');
        const extension = new URL(url).pathname.split('.').pop()?.toLowerCase();
        const types: Record<string, string> = {
          jpg: 'image/jpeg',
          jpeg: 'image/jpeg',
          png: 'image/png',
          webp: 'image/webp',
          gif: 'image/gif',
          avif: 'image/avif',
          mp4: 'video/mp4',
          webm: 'video/webm',
          mp3: 'audio/mpeg',
          m4a: 'audio/mp4',
        };
        media.push({
          type,
          url,
          previewUrl:
            type === 'image'
              ? url
              : typeof node.properties.poster === 'string'
                ? node.properties.poster
                : null,
          description: typeof node.properties.alt === 'string' ? node.properties.alt : null,
          mediaType:
            String(
              node.properties.type ?? source?.properties.type ?? types[extension ?? ''] ?? '',
            ) || undefined,
          width: typeof node.properties.width === 'number' ? node.properties.width : undefined,
          height: typeof node.properties.height === 'number' ? node.properties.height : undefined,
        });
      }
    }
    media.push(...findMedia(node));
  }
  return media;
}

export async function renderStreamPreview(entry: Entry, origin: string) {
  const url = new URL(`/stream/${entry.id}/`, origin).href;
  const { Content } = await render(entry);
  const container = await AstroContainer.create();
  container.addServerRenderer({ renderer: mdxRenderer });
  container.addServerRenderer({ renderer: reactRenderer });
  container.addClientRenderer({ name: '@astrojs/react', entrypoint: '@astrojs/react/client.js' });
  const tree = fromHtml(await container.renderToString(Content, { request: new Request(url) }), {
    fragment: true,
  });
  cleanHtml(tree, url);
  return {
    id: getStreamSocialId(entry),
    url,
    activityUrl: new URL(`/users/matthew/statuses/${getStreamSocialId(entry)}`, origin).href,
    actorUrl: new URL('/users/matthew.json', origin).href,
    iconUrl: new URL('/apple-touch-icon.png', origin).href,
    html: toHtml(tree),
    text: toText(tree).trim(),
    media: findMedia(tree),
  };
}

type Preview = Awaited<ReturnType<typeof renderStreamPreview>>;

export function streamActivity(entry: Entry, preview: Preview) {
  return {
    '@context': 'https://www.w3.org/ns/activitystreams',
    id: preview.activityUrl,
    type: 'Note',
    attributedTo: preview.actorUrl,
    published: entry.data.pubDate.toISOString(),
    to: ['https://www.w3.org/ns/activitystreams#Public'],
    url: preview.url,
    content: preview.html,
    attachment: preview.media.map((media) => ({
      type: media.type === 'image' ? 'Image' : media.type === 'video' ? 'Video' : 'Audio',
      mediaType: media.mediaType,
      url: media.url,
      name: media.description,
      width: media.width,
      height: media.height,
    })),
  };
}

export function streamStatus(entry: Entry, preview: Preview) {
  const home = new URL('/', preview.url).href;
  return {
    id: preview.id,
    uri: preview.activityUrl,
    url: preview.url,
    created_at: entry.data.pubDate.toISOString(),
    edited_at: null,
    content: preview.html,
    visibility: 'public',
    sensitive: false,
    spoiler_text: '',
    language: 'en',
    reblog: null,
    in_reply_to_id: null,
    in_reply_to_account_id: null,
    favourites_count: 0,
    reblogs_count: 0,
    replies_count: 0,
    emojis: [],
    mentions: [],
    tags: [],
    card: null,
    poll: null,
    account: {
      id: '1',
      username: 'matthew',
      acct: 'matthew',
      display_name: STREAM_AUTHOR,
      url: home,
      uri: preview.actorUrl,
      avatar: preview.iconUrl,
      avatar_static: preview.iconUrl,
      locked: false,
      bot: false,
      group: false,
      discoverable: false,
      created_at: entry.data.pubDate.toISOString(),
      note: '',
      header: '',
      header_static: '',
      followers_count: 0,
      following_count: 0,
      statuses_count: 0,
      emojis: [],
      fields: [],
    },
    application: { name: 'matthew!', website: new URL('/stream/', home).href },
    media_attachments: preview.media.map((media, index) => ({
      id: `${preview.id}-${index}`,
      type: media.type,
      url: media.url,
      preview_url: media.previewUrl,
      remote_url: null,
      text_url: null,
      description: media.description,
      meta:
        media.width && media.height
          ? {
              original: {
                width: media.width,
                height: media.height,
                size: `${media.width}x${media.height}`,
                aspect: media.width / media.height,
              },
            }
          : {},
    })),
  };
}

export function socialJson(data: unknown, activity = false) {
  return new Response(JSON.stringify(data), {
    headers: {
      'Content-Type': `${activity ? 'application/activity+json' : 'application/json'}; charset=utf-8`,
      ...(import.meta.env.DEV ? { 'Cache-Control': 'no-store' } : {}),
    },
  });
}
