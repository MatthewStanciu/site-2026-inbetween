import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getStreamEntries, formatStreamDate } from '../../lib/stream';

function escapeXml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export async function GET(context: APIContext) {
  return rss({
    title: 'matthew! — stream',
    description: 'Small thoughts and updates by Matthew Stanciu.',
    site: new URL('/stream/', context.site!),
    items: (await getStreamEntries()).map((entry) => ({
      title: formatStreamDate(entry.data.pubDate),
      pubDate: entry.data.pubDate,
      description: entry.body,
      link: `/stream/${entry.id}/`,
      customData: entry.data.rssGuid
        ? `<guid isPermaLink="true">${escapeXml(entry.data.rssGuid)}</guid>`
        : undefined,
    })),
  });
}
