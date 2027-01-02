import type { APIRoute } from 'astro';
import { getSocialOrigin } from '../../lib/site';
import { socialJson, STREAM_AUTHOR } from '../../lib/stream-social';

export const GET: APIRoute = ({ url, site }) => {
  const origin = getSocialOrigin(url, site);
  return socialJson(
    {
      '@context': 'https://www.w3.org/ns/activitystreams',
      id: new URL('/users/matthew.json', origin).href,
      type: 'Person',
      preferredUsername: 'matthew',
      name: STREAM_AUTHOR,
      url: new URL('/', origin).href,
      icon: {
        type: 'Image',
        mediaType: 'image/png',
        url: new URL('/apple-touch-icon.png', origin).href,
      },
    },
    true,
  );
};
