import type { renderStreamPreview } from './stream-social';

type Preview = Awaited<ReturnType<typeof renderStreamPreview>>;

const escapeMarkdown = (text: string) => text.replace(/[\\`*_~|<>\[\]]/g, '\\$&');

// Discord component embeds have a 3,000-byte limit, including JSON escaping.
// Keep this separate from ActivityStreams so Messages retains its native card.
export function serializeStreamDiscordEmbed(preview: Preview, author: string, date: string) {
  const body = { type: 10, content: escapeMarkdown(preview.text) };
  const gallery = {
    type: 12,
    items: preview.media
      .filter((media) => media.type !== 'audio' && media.url.length <= 2048)
      .slice(0, 10)
      .map((media) => ({
        media: { url: media.url },
        ...(media.description ? { description: media.description.slice(0, 256) } : {}),
      })),
  };
  const payload = () => ({
    component: {
      type: 17,
      accent_color: 0x007c69,
      components: [
        {
          type: 9,
          components: [{ type: 10, content: `**[${escapeMarkdown(author)}](${new URL('/', preview.url).href})**` }],
          accessory: { type: 11, size: 4, media: { url: preview.iconUrl }, description: author },
        },
        ...(body.content ? [body] : []),
        ...(gallery.items.length ? [gallery] : []),
        { type: 10, content: `-# [${date}](${preview.url})` },
      ],
    },
  });
  // Escape HTML delimiters before measuring, so authored text cannot close the script.
  const serialize = () => JSON.stringify(payload()).replace(/</g, '\\u003c');
  const bytes = (json: string) => new TextEncoder().encode(json).length;
  while (gallery.items.length && bytes(serialize()) > 3000) gallery.items.pop();
  if (bytes(serialize()) > 3000) {
    const characters = Array.from(preview.text);
    let start = 0;
    let end = characters.length;
    while (start < end) {
      const length = Math.ceil((start + end) / 2);
      body.content = `${escapeMarkdown(characters.slice(0, length).join(''))}…`;
      if (bytes(serialize()) <= 3000) start = length;
      else end = length - 1;
    }
    body.content = `${escapeMarkdown(characters.slice(0, start).join(''))}…`;
  }
  const json = serialize();
  return bytes(json) <= 3000 ? json : undefined;
}
