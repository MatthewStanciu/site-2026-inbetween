import type { APIRoute } from 'astro';
import { getStreamEntries } from '../../../../lib/stream';
import { getSocialOrigin } from '../../../../lib/site';
import { socialJson, STREAM_AUTHOR } from '../../../../lib/stream-social';

export async function getStaticPaths() {
  return (await getStreamEntries()).map((entry) => ({ params: { id: entry.id } }));
}

export const GET: APIRoute = ({ url, site }) => {
  const origin = getSocialOrigin(url, site);
  return socialJson({
    version: '1.0',
    type: 'link',
    author_name: STREAM_AUTHOR,
    author_url: new URL('/', origin).href,
  });
};
