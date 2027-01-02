import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPosts } from '../lib/posts';

function escapeXml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export async function GET(context: APIContext) {
  const posts = await getPosts();
  return rss({
    title: 'matthew!',
    description: 'Writing by Matthew Stanciu.',
    site: context.site!,
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.pubDate,
      description: post.data.description,
      categories: [post.data.type],
      link: `/writing/${post.id}/`,
      customData: post.data.rssGuid
        ? `<guid isPermaLink="true">${escapeXml(post.data.rssGuid)}</guid>`
        : undefined,
    })),
  });
}
