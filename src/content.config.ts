import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const writing = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/writing' }),
  schema: z.object({
    title: z.string(),
    type: z.enum(['post', 'note']).default('post'),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    description: z.string().optional(),
    rssGuid: z.url().optional(),
    draft: z.boolean().default(false),
    parent: reference('writing').optional(),
    og: z
      .object({
        layout: z.enum(['photo', 'portrait']).default('photo'),
        portrait: z.string().optional(),
      })
      .optional(),
  }),
});

const stream = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/stream' }),
  schema: z.object({
    pubDate: z.coerce.date(),
    rssGuid: z.url().optional(),
  }),
});

export const collections = { writing, stream };
