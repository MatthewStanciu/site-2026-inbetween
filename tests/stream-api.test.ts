import assert from 'node:assert/strict';
import test from 'node:test';
import { createStreamApi } from '../src/lib/stream-api';
import { streamEntryFromRow, type StreamEntry } from '../src/lib/stream';
import { getStreamSocialId } from '../src/lib/stream-identity';
import { renderStreamMarkdown } from '../src/lib/stream-markdown';
import { serializeStreamDiscordEmbed } from '../src/lib/stream-discord';
import { renderStreamPreview } from '../src/lib/stream-social';

const token = 'test-token-only-not-a-real-credential';
const date = '2027-01-02T12:00:00.000Z';

test('database Date objects and timestamp strings retain fractional-second precision', () => {
  const timestamp = '2001-02-03T04:05:06.789Z';
  for (const value of [timestamp, new Date(timestamp)]) {
    const entry = streamEntryFromRow({ id: '1', social_id: '2', body: 'hello', published_at: value, updated_at: value });
    assert.equal(entry.data.pubDate.toISOString(), timestamp);
    assert.equal(entry.data.updatedDate?.toISOString(), timestamp);
  }
});

function fixture() {
  const entries = new Map<string, StreamEntry>();
  let writes = 0;
  const store = {
    async list(limit = 50) {
      return [...entries.values()].sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf()).slice(0, limit);
    },
    async get(id: string) { return entries.get(id); },
    async create(body: string, pubDate = new Date()) {
      writes++;
      const id = String(Math.floor(pubDate.valueOf() / 1000));
      if (entries.has(id)) return undefined;
      const entry = { id, socialId: getStreamSocialId({ id, data: {} }), body, data: { pubDate } };
      entries.set(id, entry);
      return entry;
    },
    async update(id: string, updates: { body?: string; pubDate?: Date }) {
      writes++;
      const entry = entries.get(id);
      if (!entry) return undefined;
      entry.body = updates.body ?? entry.body;
      entry.data.pubDate = updates.pubDate ?? entry.data.pubDate;
      entry.data.updatedDate = new Date();
      return entry;
    },
    async delete(id: string) { writes++; return entries.delete(id); },
  };
  return { store, entries, writes: () => writes, api: createStreamApi(store, () => token) };
}

function request(method: string, body?: unknown, authorized = true, path = '/api/stream') {
  return new Request(`https://example.com${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(authorized ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

test('all write operations reject unauthorized requests before touching storage', async () => {
  const { api, writes } = fixture();
  assert.equal((await api.create(request('POST', { body: 'hello' }, false))).status, 401);
  assert.equal((await api.update(request('PATCH', { body: 'hello' }, false), '1')).status, 401);
  assert.equal((await api.delete(request('DELETE', undefined, false), '1')).status, 401);
  const wrongToken = request('POST', { body: 'hello' });
  wrongToken.headers.set('Authorization', 'Bearer wrong');
  assert.equal((await api.create(wrongToken)).status, 401);
  assert.equal(writes(), 0);
});

test('an unset token disables publishing while public reads stay available', async () => {
  const { store } = fixture();
  const api = createStreamApi(store, () => undefined);
  assert.equal((await api.create(request('POST', { body: 'hello' }))).status, 503);
  assert.equal((await api.list(request('GET', undefined, false))).status, 200);
});

test('create, read, edit, and delete preserve the permanent timestamp ID', async () => {
  const { api } = fixture();
  const created = await api.create(request('POST', { body: '**hello**', pubDate: date }));
  assert.equal(created.status, 201);
  const first = await created.json();
  assert.equal(first.id, String(Date.parse(date) / 1000));
  assert.equal(created.headers.get('Location'), `https://example.com/stream/${first.id}/`);
  assert.equal(created.headers.get('Cache-Control'), 'no-store');
  const edited = await api.update(request('PATCH', { body: 'edited', pubDate: '2026-12-01T00:00:00Z' }), first.id);
  const next = await edited.json();
  assert.equal(next.id, first.id);
  assert.equal(next.body, 'edited');
  assert(next.updatedDate);
  assert.equal((await api.get(request('GET', undefined, false), first.id)).status, 200);
  assert.equal((await api.delete(request('DELETE'), first.id)).status, 204);
  assert.equal((await api.get(request('GET', undefined, false), first.id)).status, 404);
});

test('timestamp collisions return 409 without overwriting the earlier entry', async () => {
  const { api, entries } = fixture();
  assert.equal((await api.create(request('POST', { body: 'original', pubDate: date }))).status, 201);
  assert.equal((await api.create(request('POST', { body: 'replacement', pubDate: date }))).status, 409);
  assert.equal([...entries.values()][0].body, 'original');
});

test('invalid bodies, dates, and unknown fields never reach storage', async () => {
  const { api, writes } = fixture();
  for (const body of [{}, { body: '' }, { body: '   ' }, { body: 5 }, { body: 'x', pubDate: 'not a date' },
    { body: 'x', pubDate: '1969-01-01T00:00:00Z' }, { body: 'x', draft: true }, { body: 'x'.repeat(100_001) }]) {
    assert.equal((await api.create(request('POST', body))).status, 400);
  }
  assert.equal((await api.update(request('PATCH', {}), '1')).status, 400);
  assert.equal((await api.update(request('PATCH', { body: 'x' }), 'invalid')).status, 404);
  assert.equal(writes(), 0);
});

test('content type, malformed JSON, and request size are checked', async () => {
  const { api } = fixture();
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  assert.equal((await api.create(new Request('https://example.com/api/stream', { method: 'POST', headers, body: '{' }))).status, 400);
  assert.equal((await api.create(new Request('https://example.com/api/stream', {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: 'hello',
  }))).status, 415);
  assert.equal((await api.create(request('POST', { body: 'x'.repeat(130_000) }))).status, 413);
});

test('public list is date ordered and validates limits; missing entries return 404', async () => {
  const { api } = fixture();
  await api.create(request('POST', { body: 'older', pubDate: '2026-12-01T00:00:00Z' }));
  await api.create(request('POST', { body: 'newer', pubDate: date }));
  const result = await (await api.list(request('GET', undefined, false, '/api/stream?limit=1'))).json();
  assert.equal(result.entries.length, 1);
  assert.equal(result.entries[0].body, 'newer');
  for (const limit of ['0', '101', 'a', '1.5']) {
    assert.equal((await api.list(request('GET', undefined, false, `/api/stream?limit=${limit}`))).status, 400);
  }
  assert.equal((await api.get(request('GET', undefined, false), '9999999999')).status, 404);
  assert.equal((await api.delete(request('DELETE'), '9999999999')).status, 404);
});

test('Markdown preserves formatting and links without executing HTML or MDX', async () => {
  const result = await renderStreamMarkdown(
    '**hello** [link](/writing/) ![image](/photo.jpg)\n\n<script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">bad</a>\n\n{process.env.STREAM_API_TOKEN}',
    'https://example.com/stream/1/',
  );
  assert(result.html.includes('<strong>hello</strong>'));
  assert(result.html.includes('href="https://example.com/writing/"'));
  assert(result.html.includes('target="_blank"'));
  assert(!result.html.includes('<script'));
  assert(!result.html.includes('onerror'));
  assert(!result.html.includes('javascript:'));
  assert(result.text.includes('{process.env.STREAM_API_TOKEN}'));
  assert.equal(result.media[0].url, 'https://example.com/photo.jpg');
});

test('existing RSS identities preserve sharing IDs after migration', () => {
  assert.equal(getStreamSocialId({ id: '1798855832', data: { rssGuid: 'https://matthewstanciu.com/log/2027-01-01-hello/' } }), '1150887675078660595');
});

test('Discord cards preserve body text and escape inline JSON within byte limits', async () => {
  const entry: StreamEntry = { id: '1', socialId: '42', body: '😀 <script>bad</script>\n\n'.repeat(1000), data: { pubDate: new Date(date) } };
  const preview = await renderStreamPreview(entry, 'https://example.com');
  assert.equal(preview.id, '42');
  const json = serializeStreamDiscordEmbed(preview, 'Matthew Stanciu', '7:30 PM · Jan 1, 2027')!;
  assert(Buffer.byteLength(json) <= 3000);
  assert(!json.includes('<'));
  assert.equal(JSON.parse(json).component.type, 17);
});
