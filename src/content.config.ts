import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const lessons = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/lessons' }),
  schema: z.object({
    title: z.string(),
    /** Lesson number, e.g. "2.3" */
    number: z.string(),
    /** Chapter slug from src/data/chapters.ts */
    chapter: z.string(),
    /** URL segment; must match the lesson's slug in chapters.ts */
    slug: z.string(),
    summary: z.string(),
    objectives: z.array(z.number().int().min(1).max(6)),
    minutes: z.number().int(),
    readings: z
      .array(z.object({ book: z.string(), section: z.string(), url: z.url() }))
      .default([]),
    sims: z.array(z.string()).default([]),
    updated: z.coerce.date(),
  }),
});

/** One connection of a brain part: the other part, and what travels along it */
const link = z.object({ to: z.string(), what: z.string() });

/** One file per page of the brain atlas. The name and the one-line job stand in src/sims/shared/brain/regions.ts and src/atlas/places.ts. */
const atlas = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/atlas' }),
  schema: z.strictObject({
    /** How many there are, and how large, in words that you can picture */
    size: z.string(),
    /** How to find it */
    where: z.string(),
    /** Other names: shown on the page, and looked for in the lessons */
    also: z.array(z.string()).default([]),
    /** More words to look for in the lessons, not shown */
    words: z.array(z.string()).default([]),
    /** Lessons that teach it without its name; the others are found by themselves */
    lessons: z.array(z.string()).default([]),
    /** Everyday words for the search box: what would you type if you did not know the name? */
    find: z.array(z.string()),
    /** Where the word comes from; the glossary is used when this is missing */
    roots: z.string().optional(),
    /** Entry of the glossary, when it has another name there */
    glossary: z.string().optional(),
    in: z.array(link).default([]),
    out: z.array(link).default([]),
    /** A common mistake */
    mixup: z.string().optional(),
  }),
});

export const collections = { lessons, atlas };
