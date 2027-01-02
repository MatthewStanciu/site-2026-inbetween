import { createHash } from 'node:crypto';

export function getStreamSocialId(entry: { id: string; data: { rssGuid?: string } }) {
  const originalPath = entry.data.rssGuid ? new URL(entry.data.rssGuid).pathname : undefined;
  const identity =
    originalPath && /^\/(stream|log)\//.test(originalPath)
      ? originalPath.replace(/^\/(stream|log)\//, '').replace(/\/$/, '')
      : (entry.data.rssGuid ?? entry.id);
  const hash = createHash('sha256').update(identity).digest().readBigUInt64BE();
  return (hash & 0x7fffffffffffffffn || 1n).toString();
}
