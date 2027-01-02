import { timingSafeEqual } from 'node:crypto';
import { z } from 'astro/zod';
import type { StreamEntry } from './stream';
import { StreamConfigurationError } from './stream-env';

interface StreamStore {
  list(limit?: number): Promise<StreamEntry[]>;
  get(id: string): Promise<StreamEntry | undefined>;
  create(body: string, pubDate?: Date): Promise<StreamEntry | undefined>;
  update(id: string, updates: { body?: string; pubDate?: Date }): Promise<StreamEntry | undefined>;
  delete(id: string): Promise<boolean>;
}

const fields = {
  body: z
    .string()
    .max(100_000)
    .refine((body) => body.trim().length > 0, 'Body must not be empty.'),
  pubDate: z.iso
    .datetime({ offset: true })
    .refine((value) => Date.parse(value) >= 1000, 'Date must be after the Unix epoch.'),
};
const createSchema = z.object({ body: fields.body, pubDate: fields.pubDate.optional() }).strict();
const updateSchema = z
  .object({ body: fields.body.optional(), pubDate: fields.pubDate.optional() })
  .strict()
  .refine(
    (value) => value.body !== undefined || value.pubDate !== undefined,
    'Supply body or pubDate.',
  );

function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

function serialize(entry: StreamEntry, request: Request) {
  return {
    id: entry.id,
    body: entry.body,
    pubDate: entry.data.pubDate.toISOString(),
    updatedDate: entry.data.updatedDate?.toISOString() ?? null,
    url: new URL(`/stream/${entry.id}/`, request.url).href,
  };
}

async function readJson(request: Request) {
  if (
    request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
  ) {
    return json({ error: 'Use Content-Type: application/json.' }, 415);
  }
  const text = await request.text();
  if (Buffer.byteLength(text) > 128_000) return json({ error: 'Request body is too large.' }, 413);
  try {
    return { value: JSON.parse(text) as unknown };
  } catch {
    return json({ error: 'Invalid JSON.' }, 400);
  }
}

export function createStreamApi(store: StreamStore, getToken: () => string | undefined) {
  function authorize(request: Request) {
    const token = getToken();
    if (!token) return json({ error: 'Stream publishing is not configured.' }, 503);
    const supplied = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1] ?? '';
    const actual = Buffer.from(supplied);
    const expected = Buffer.from(token);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      return json({ error: 'Unauthorized.' }, 401, { 'WWW-Authenticate': 'Bearer' });
    }
  }

  async function run(operation: () => Promise<Response>) {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof StreamConfigurationError)
        return json({ error: 'Stream database is not configured.' }, 503);
      // Keep database connection details and request credentials out of responses/logs.
      console.error(
        'Stream database request failed.',
        error instanceof Error ? error.name : 'Unknown error',
      );
      return json({ error: 'Stream database is temporarily unavailable.' }, 503);
    }
  }

  return {
    list(request: Request) {
      return run(async () => {
        const limit = Number(new URL(request.url).searchParams.get('limit') ?? 50);
        if (!Number.isInteger(limit) || limit < 1 || limit > 100)
          return json({ error: 'limit must be between 1 and 100.' }, 400);
        return json({
          entries: (await store.list(limit)).map((entry) => serialize(entry, request)),
        });
      });
    },
    get(request: Request, id: string) {
      return run(async () => {
        if (!/^[1-9]\d{0,14}$/.test(id)) return json({ error: 'Entry not found.' }, 404);
        const entry = await store.get(id);
        return entry ? json(serialize(entry, request)) : json({ error: 'Entry not found.' }, 404);
      });
    },
    create(request: Request) {
      return run(async () => {
        const denied = authorize(request);
        if (denied) return denied;
        const input = await readJson(request);
        if (input instanceof Response) return input;
        const parsed = createSchema.safeParse(input.value);
        if (!parsed.success)
          return json({ error: 'Invalid entry.', issues: parsed.error.issues }, 400);
        const entry = await store.create(
          parsed.data.body,
          parsed.data.pubDate ? new Date(parsed.data.pubDate) : undefined,
        );
        if (!entry)
          return json(
            {
              error:
                'An entry already exists for this timestamp. Use another pubDate or retry in a second.',
            },
            409,
          );
        const result = serialize(entry, request);
        return json(result, 201, { Location: result.url });
      });
    },
    update(request: Request, id: string) {
      return run(async () => {
        const denied = authorize(request);
        if (denied) return denied;
        if (!/^[1-9]\d{0,14}$/.test(id)) return json({ error: 'Entry not found.' }, 404);
        const input = await readJson(request);
        if (input instanceof Response) return input;
        const parsed = updateSchema.safeParse(input.value);
        if (!parsed.success)
          return json({ error: 'Invalid update.', issues: parsed.error.issues }, 400);
        const entry = await store.update(id, {
          body: parsed.data.body,
          pubDate: parsed.data.pubDate ? new Date(parsed.data.pubDate) : undefined,
        });
        return entry ? json(serialize(entry, request)) : json({ error: 'Entry not found.' }, 404);
      });
    },
    delete(request: Request, id: string) {
      return run(async () => {
        const denied = authorize(request);
        if (denied) return denied;
        if (!/^[1-9]\d{0,14}$/.test(id)) return json({ error: 'Entry not found.' }, 404);
        if (!(await store.delete(id))) return json({ error: 'Entry not found.' }, 404);
        return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
      });
    },
  };
}
