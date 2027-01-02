import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getStreamEntries, formatStreamDate } from '../../lib/stream';
import { renderStreamMarkdown } from '../../lib/stream-markdown';

export const prerender = false;

function escapeXml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export async function GET(context: APIContext) {
  const entries = await getStreamEntries(100);
  const response = await rss({
    title: 'matthew! — stream',
    description: 'Small thoughts and updates by Matthew Stanciu.',
    site: new URL('/stream/', context.site!),
    items: await Promise.all(
      entries.map(async (entry) => ({
        title: formatStreamDate(entry.data.pubDate),
        pubDate: entry.data.pubDate,
        content: (
          await renderStreamMarkdown(
            entry.body,
            new URL(`/stream/${entry.id}/`, context.site!).href,
          )
        ).html,
        link: `/stream/${entry.id}/`,
        customData: entry.data.rssGuid
          ? `<guid isPermaLink="true">${escapeXml(entry.data.rssGuid)}</guid>`
          : undefined,
      })),
    ),
  });
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
