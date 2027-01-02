import type { APIRoute } from 'astro';
import { streamApi } from '../../../lib/stream-api-server';

export const prerender = false;
export const GET: APIRoute = ({ request }) => streamApi.list(request);
export const POST: APIRoute = ({ request }) => streamApi.create(request);
