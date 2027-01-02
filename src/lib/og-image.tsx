import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import type { CollectionEntry } from 'astro:content';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import stylesheet from '../styles/global.css?raw';
import { formatDate } from './posts';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const fontData = readFile(join(process.cwd(), 'public/ABCProphetVariableEdu-Regular.woff2'));
const background = stylesheet.match(/background-color:\s*(#[\da-f]+)/i)?.[1];

type OgImageOptions = NonNullable<CollectionEntry<'writing'>['data']['og']>;

async function loadPublicImage(path: string) {
  const publicDirectory = resolve(process.cwd(), 'public');
  const imagePath = resolve(publicDirectory, path.replace(/^\/+/, ''));
  if (!imagePath.startsWith(publicDirectory + sep)) {
    throw new Error('OG image paths must point to a file inside public/.');
  }

  const extension = extname(imagePath).slice(1).toLowerCase();
  const mimeType =
    extension === 'jpg'
      ? 'image/jpeg'
      : extension === 'svg'
        ? 'image/svg+xml'
        : `image/${extension}`;
  const data = await readFile(imagePath);
  return `data:${mimeType};base64,${data.toString('base64')}`;
}

export async function renderOgImage(
  title: string,
  date: Date,
  options?: OgImageOptions,
  parentTitle?: string,
) {
  if (!background) throw new Error('The site background color is missing.');
  const photoLayout = (options?.layout ?? 'photo') === 'photo';
  const [font, image] = await Promise.all([
    fontData,
    loadPublicImage(photoLayout ? '/og-background.jpg' : (options?.portrait ?? '/og-image.jpg')),
  ]);

  for (let fontSize = photoLayout ? 72 : 64; fontSize >= 24; fontSize -= 4) {
    let contentHeight = 0;
    const svg = await satori(
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          position: 'relative',
          width: '100%',
          height: '100%',
          boxSizing: 'border-box',
          backgroundColor: background,
          color: photoLayout ? '#fff' : '#000',
          fontFamily: 'ABC Prophet',
          textAlign: 'left',
        }}
      >
        {photoLayout && (
          <img
            src={image}
            width={OG_WIDTH}
            height={OG_HEIGHT}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: OG_WIDTH,
              height: OG_HEIGHT,
              objectFit: 'cover',
              objectPosition: '50% 35%',
            }}
          />
        )}
        {photoLayout && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: '100%',
              height: '100%',
              backgroundColor: 'rgba(0, 0, 0, 0.64)',
            }}
          />
        )}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            position: 'relative',
            width: photoLayout ? '100%' : OG_WIDTH - 340,
            height: '100%',
            boxSizing: 'border-box',
            padding: photoLayout ? 80 : '80px 64px 80px 80px',
          }}
        >
          <div id="og-copy" style={{ display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
            {parentTitle && (
              <div
                style={{
                  marginBottom: 24,
                  fontSize: Math.max(18, Math.min(30, fontSize * 0.5)),
                  lineHeight: 1.3,
                  color: photoLayout ? 'rgba(255, 255, 255, 0.75)' : '#68705c',
                  overflowWrap: 'anywhere',
                }}
              >
                {parentTitle}
              </div>
            )}
            <div style={{ display: 'flex', gap: parentTitle ? 24 : 0 }}>
              {parentTitle && (
                <div
                  style={{
                    fontSize,
                    lineHeight: 1.12,
                    flexShrink: 0,
                    color: photoLayout ? 'rgba(255, 255, 255, 0.75)' : '#007c69',
                  }}
                >
                  ↳
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                <div
                  style={{ fontSize, fontWeight: 700, lineHeight: 1.12, overflowWrap: 'anywhere' }}
                >
                  {title}
                </div>
                <div
                  style={{
                    marginTop: 28,
                    fontSize: 30,
                    lineHeight: 1.3,
                    color: photoLayout ? 'rgba(255, 255, 255, 0.75)' : '#68705c',
                  }}
                >
                  {formatDate(date)}
                </div>
              </div>
            </div>
          </div>
          <div
            style={{ position: 'absolute', left: 80, bottom: 48, fontSize: 32, fontWeight: 700 }}
          >
            matthew!
          </div>
        </div>
        {!photoLayout && (
          <img
            src={image}
            width={340}
            height={OG_HEIGHT}
            style={{ width: 340, height: OG_HEIGHT, objectFit: 'cover', flexShrink: 0 }}
          />
        )}
      </div>,
      {
        width: OG_WIDTH,
        height: OG_HEIGHT,
        fonts: [
          { name: 'ABC Prophet', data: font, weight: 400, style: 'normal' },
          { name: 'ABC Prophet', data: font, weight: 700, style: 'normal' },
        ],
        onNodeDetected(node) {
          if (node.props.id === 'og-copy') contentHeight = node.height;
        },
      },
    );

    if (contentHeight <= OG_HEIGHT - 200) {
      return new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng();
    }
  }

  throw new Error(`The post title is too long to fit its OG image: ${title}`);
}
