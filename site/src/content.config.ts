// Blog: one Markdown file per article and language, src/content/blog/<lang>/<slug>.md. The same slug in each
// language is the same article (hreflang links them). `feature` ties a guide to its feature page.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    photo: z.string(),
    feature: z.string().optional(),
    tags: z.array(z.string()).default([]),
  }),
});
export const collections = { blog };
