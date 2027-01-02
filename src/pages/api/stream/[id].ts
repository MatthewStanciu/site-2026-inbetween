import type { APIRoute } from 'astro';
import { streamApi } from '../../../lib/stream-api-server';

export const prerender = false;
export const GET: APIRoute = ({ request, params }) => streamApi.get(request, params.id!);
export const PATCH: APIRoute = ({ request, params }) => streamApi.update(request, params.id!);
export const DELETE: APIRoute = ({ request, params }) => streamApi.delete(request, params.id!);
