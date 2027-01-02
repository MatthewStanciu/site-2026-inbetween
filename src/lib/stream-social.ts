import type { StreamEntry } from './stream';
import { renderStreamMarkdown } from './stream-markdown';

export const STREAM_AUTHOR = 'Matthew Stanciu';
export const STREAM_SITE_NAME = 'matthew! — stream';

export async function renderStreamPreview(entry: StreamEntry, origin: string) {
  const url = new URL(`/stream/${entry.id}/`, origin).href;
  const content = await renderStreamMarkdown(entry.body, url);
  return {
    id: entry.socialId,
    url,
    activityUrl: new URL(`/users/matthew/statuses/${entry.socialId}`, origin).href,
    actorUrl: new URL('/users/matthew.json', origin).href,
    iconUrl: new URL('/apple-touch-icon.png', origin).href,
    ...content,
  };
}

type Preview = Awaited<ReturnType<typeof renderStreamPreview>>;

export function streamActivity(entry: StreamEntry, preview: Preview) {
  return {
    '@context': 'https://www.w3.org/ns/activitystreams',
    id: preview.activityUrl,
    type: 'Note',
    attributedTo: preview.actorUrl,
    published: entry.data.pubDate.toISOString(),
    updated: entry.data.updatedDate?.toISOString(),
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

export function streamStatus(entry: StreamEntry, preview: Preview) {
  const home = new URL('/', preview.url).href;
  return {
    id: preview.id,
    uri: preview.activityUrl,
    url: preview.url,
    created_at: entry.data.pubDate.toISOString(),
    edited_at: entry.data.updatedDate?.toISOString() ?? null,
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
      'Cache-Control': 'no-store',
    },
  });
}
