import { getCollection } from 'astro:content';

export async function getStreamEntries() {
  return (await getCollection('stream')).sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf() || b.id.localeCompare(a.id),
  );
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
