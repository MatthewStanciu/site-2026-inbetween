import type { APIRoute } from 'astro';
import { getEntry, type CollectionEntry } from 'astro:content';
import { getPosts } from '../../lib/posts';
import { renderOgImage } from '../../lib/og-image';

export async function getStaticPaths() {
  const posts = await getPosts(import.meta.env.DEV);
  return posts.map((post) => ({ params: { id: post.id }, props: { post } }));
}

export const GET: APIRoute = async ({ props }) => {
  const post = props.post as CollectionEntry<'writing'>;
  const parent = post.data.parent ? await getEntry(post.data.parent) : undefined;
  const png = await renderOgImage(
    post.data.title,
    post.data.pubDate,
    post.data.og,
    parent?.data.title,
  );

  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      ...(import.meta.env.DEV ? { 'Cache-Control': 'no-store' } : {}),
    },
  });
};
