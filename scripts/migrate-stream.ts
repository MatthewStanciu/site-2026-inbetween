import { readFile } from 'node:fs/promises';
import { neon } from '@neondatabase/serverless';
import { getStreamSocialId } from '../src/lib/stream-identity';

if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL before running the migration.');
const sql = neon(process.env.DATABASE_URL);
const schema = await readFile(new URL('../db/001_stream.sql', import.meta.url), 'utf8');
await sql.transaction(
  schema
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean)
    .map((statement) => sql.query(statement)),
);

interface SeedEntry {
  id: string;
  body: string;
  pubDate: string;
  rssGuid?: string;
}
const seed: SeedEntry[] = JSON.parse(
  await readFile(new URL('../db/stream-seed.json', import.meta.url), 'utf8'),
);
const applied = await sql`SELECT name FROM stream_migrations WHERE name = '001-stream-import'`;
if (applied.length) {
  console.log('Stream schema ready. Initial import was already applied.');
} else {
  const queries = seed.map((entry) => {
    const socialId = getStreamSocialId({ id: entry.id, data: { rssGuid: entry.rssGuid } });
    return sql`
    INSERT INTO stream_entries (id, social_id, body, published_at, rss_guid)
    VALUES (${entry.id}, ${socialId}, ${entry.body}, ${entry.pubDate}, ${entry.rssGuid ?? null})
    ON CONFLICT DO NOTHING RETURNING id`;
  });
  const results = await sql.transaction([
    ...queries,
    sql`INSERT INTO stream_migrations (name) VALUES ('001-stream-import') ON CONFLICT DO NOTHING RETURNING name`,
  ]);
  const imported = results.slice(0, -1).reduce((count, rows) => count + rows.length, 0);
  console.log(
    `Stream schema ready. Imported ${imported} entries; existing entries were left unchanged.`,
  );
}
