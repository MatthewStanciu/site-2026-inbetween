import type { APIRoute } from 'astro';
import type { CollectionEntry } from 'astro:content';
import { getSocialOrigin } from '../../../../lib/site';
import {
  getStreamSocialPaths,
  renderStreamPreview,
  socialJson,
  streamActivity,
} from '../../../../lib/stream-social';

export const getStaticPaths = getStreamSocialPaths;

export const GET: APIRoute = async ({ props, url, site }) => {
  const entry = props.entry as CollectionEntry<'stream'>;
  const preview = await renderStreamPreview(entry, getSocialOrigin(url, site));
  return socialJson(streamActivity(entry, preview), true);
};
