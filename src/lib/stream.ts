import { neon } from '@neondatabase/serverless';
import { getStreamSocialId } from './stream-identity';
import { streamEnv, StreamConfigurationError } from './stream-env';

export interface StreamEntry {
  id: string;
  socialId: string;
  body: string;
  data: { pubDate: Date; updatedDate?: Date; rssGuid?: string };
}

function database() {
  const url = streamEnv('DATABASE_URL');
  if (!url) throw new StreamConfigurationError();
  return neon(url);
}

function dateValue(value: unknown) {
  return value instanceof Date ? value : new Date(String(value));
}

export function streamEntryFromRow(row: Record<string, unknown>): StreamEntry {
  return {
    id: String(row.id),
    socialId: String(row.social_id),
    body: String(row.body),
    data: {
      pubDate: dateValue(row.published_at),
      updatedDate: row.updated_at ? dateValue(row.updated_at) : undefined,
      rssGuid: row.rss_guid ? String(row.rss_guid) : undefined,
    },
  };
}

export async function getStreamEntries(limit?: number) {
  const sql = database();
  const rows = limit
    ? await sql`SELECT * FROM stream_entries ORDER BY published_at DESC, id DESC LIMIT ${limit}`
    : await sql`SELECT * FROM stream_entries ORDER BY published_at DESC, id DESC`;
  return rows.map(streamEntryFromRow);
}

export async function getStreamEntry(id: string) {
  if (!/^[1-9]\d{0,14}$/.test(id)) return undefined;
  const sql = database();
  const rows = await sql`SELECT * FROM stream_entries WHERE id = ${id}`;
  return rows[0] ? streamEntryFromRow(rows[0]) : undefined;
}

export async function getStreamEntryBySocialId(id: string) {
  if (!/^[1-9]\d{0,18}$/.test(id)) return undefined;
  const sql = database();
  const rows = await sql`SELECT * FROM stream_entries WHERE social_id = ${id}`;
  return rows[0] ? streamEntryFromRow(rows[0]) : undefined;
}

export async function createStreamEntry(body: string, pubDate = new Date()) {
  const id = String(Math.floor(pubDate.valueOf() / 1000));
  const socialId = getStreamSocialId({ id, data: {} });
  const sql = database();
  const rows = await sql`
    INSERT INTO stream_entries (id, social_id, body, published_at)
    VALUES (${id}, ${socialId}, ${body}, ${pubDate.toISOString()})
    ON CONFLICT DO NOTHING RETURNING *`;
  return rows[0] ? streamEntryFromRow(rows[0]) : undefined;
}

export async function updateStreamEntry(id: string, updates: { body?: string; pubDate?: Date }) {
  const sql = database();
  const rows = await sql`
    UPDATE stream_entries SET
      body = COALESCE(${updates.body ?? null}, body),
      published_at = COALESCE(${updates.pubDate?.toISOString() ?? null}::timestamptz, published_at),
      updated_at = now()
    WHERE id = ${id} RETURNING *`;
  return rows[0] ? streamEntryFromRow(rows[0]) : undefined;
}

export async function deleteStreamEntry(id: string) {
  const sql = database();
  const rows = await sql`DELETE FROM stream_entries WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
}

export function formatStreamDate(date: Date) {
  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'America/Indianapolis',
  }).format(date);
  const day = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'America/Indianapolis',
  }).format(date);
  return `${time} · ${day}`.replace(/[\u00a0\u202f]/g, ' ');
}
