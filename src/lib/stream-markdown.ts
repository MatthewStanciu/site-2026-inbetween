import { marked } from 'marked';
import { fromHtml } from 'hast-util-from-html';
import { toHtml } from 'hast-util-to-html';
import { toText } from 'hast-util-to-text';

type HtmlTree = ReturnType<typeof fromHtml>;
type HtmlElement = Extract<HtmlTree['children'][number], { type: 'element' }>;
type Media = {
  type: 'image' | 'video' | 'audio';
  url: string;
  previewUrl: string | null;
  description: string | null;
  mediaType?: string;
  width?: number;
  height?: number;
};

const allowedTags = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'a',
  'blockquote',
  'code',
  'pre',
  'ul',
  'ol',
  'li',
  'img',
  'video',
  'audio',
  'source',
  'h1',
  'h2',
  'h3',
  'h4',
  'hr',
]);
const omittedTags = new Set(['script', 'style', 'noscript', 'template']);

function cleanHtml(parent: HtmlTree | HtmlElement, base: string) {
  const children: HtmlElement['children'] = [];
  for (const node of parent.children) {
    if (node.type === 'comment' || node.type === 'doctype') continue;
    if (node.type === 'element') {
      if (omittedTags.has(node.tagName)) continue;
      cleanHtml(node, base);
      if (!allowedTags.has(node.tagName)) {
        children.push(...node.children);
        continue;
      }
      const properties: HtmlElement['properties'] = {};
      for (const name of ['href', 'src', 'poster', 'alt', 'width', 'height', 'type']) {
        const value = node.properties[name];
        if (value === undefined || value === null) continue;
        if (['href', 'src', 'poster'].includes(name)) {
          try {
            const url = new URL(String(value), base);
            if (
              ['https:', 'http:'].includes(url.protocol) ||
              (name === 'href' && url.protocol === 'mailto:')
            ) {
              properties[name] = url.href;
            }
          } catch {
            /* Ignore malformed links in the preview. */
          }
        } else if (name === 'width' || name === 'height') {
          const size = Number(value);
          if (Number.isFinite(size) && size > 0) properties[name] = size;
        } else properties[name] = String(value);
      }
      if (node.tagName === 'a') {
        properties.target = '_blank';
        properties.rel = ['noopener', 'noreferrer'];
      }
      if (node.tagName === 'video' || node.tagName === 'audio') properties.controls = true;
      node.properties = properties;
    }
    children.push(node);
  }
  parent.children = children;
}

function findMedia(parent: HtmlTree | HtmlElement): Media[] {
  const media: Media[] = [];
  for (const node of parent.children) {
    if (node.type !== 'element') continue;
    if (['img', 'video', 'audio'].includes(node.tagName)) {
      const source = node.children.find(
        (child) => child.type === 'element' && child.tagName === 'source',
      ) as HtmlElement | undefined;
      const url = node.properties.src ?? source?.properties.src;
      if (typeof url === 'string') {
        const type = node.tagName === 'img' ? 'image' : (node.tagName as 'video' | 'audio');
        const extension = new URL(url).pathname.split('.').pop()?.toLowerCase();
        const types: Record<string, string> = {
          jpg: 'image/jpeg',
          jpeg: 'image/jpeg',
          png: 'image/png',
          webp: 'image/webp',
          gif: 'image/gif',
          avif: 'image/avif',
          mp4: 'video/mp4',
          webm: 'video/webm',
          mp3: 'audio/mpeg',
          m4a: 'audio/mp4',
        };
        media.push({
          type,
          url,
          previewUrl:
            type === 'image'
              ? url
              : typeof node.properties.poster === 'string'
                ? node.properties.poster
                : null,
          description: typeof node.properties.alt === 'string' ? node.properties.alt : null,
          mediaType:
            String(
              node.properties.type ?? source?.properties.type ?? types[extension ?? ''] ?? '',
            ) || undefined,
          width: typeof node.properties.width === 'number' ? node.properties.width : undefined,
          height: typeof node.properties.height === 'number' ? node.properties.height : undefined,
        });
      }
    }
    media.push(...findMedia(node));
  }
  return media;
}

export async function renderStreamMarkdown(body: string, url: string) {
  const tree = fromHtml(await marked.parse(body, { gfm: true }), { fragment: true });
  cleanHtml(tree, url);
  return { html: toHtml(tree), text: toText(tree).trim(), media: findMedia(tree) };
}
