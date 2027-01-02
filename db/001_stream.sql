CREATE TABLE IF NOT EXISTS stream_entries (
  id bigint PRIMARY KEY CHECK (id > 0),
  social_id text NOT NULL UNIQUE,
  body text NOT NULL CHECK (length(trim(body)) > 0),
  published_at timestamptz NOT NULL,
  updated_at timestamptz,
  rss_guid text
);

CREATE INDEX IF NOT EXISTS stream_entries_published_at_idx
  ON stream_entries (published_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS stream_migrations (
  name text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);
