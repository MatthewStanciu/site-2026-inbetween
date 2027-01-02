import type { APIRoute } from 'astro';
import { getSocialOrigin } from '../../../../lib/site';
import { getStreamEntryBySocialId } from '../../../../lib/stream';
import { renderStreamPreview, socialJson, streamActivity } from '../../../../lib/stream-social';

export const prerender = false;

export const GET: APIRoute = async ({ params, url, site }) => {
  const entry = await getStreamEntryBySocialId(params.id ?? '');
  if (!entry) return new Response('Stream entry not found.', { status: 404 });
  const preview = await renderStreamPreview(entry, getSocialOrigin(url, site));
  return socialJson(streamActivity(entry, preview), true);
};
