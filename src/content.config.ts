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

/** A test in a case file: guess first, then see */
const test = z.strictObject({
  /** What the person is asked to do. Reads well after "Can they do this?" */
  ask: z.string(),
  /** The same in a few words, for the two lists: 'repeat a number' */
  short: z.string(),
  works: z.boolean(),
  /** What really happened */
  say: z.string(),
  /** Entry of src/cases/abilities.ts, or several, for comparing patients */
  ability: z.union([z.string(), z.array(z.string())]).optional(),
});

/** One file per case. The text stands below; the examination and the question about the place are data. */
const cases = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/cases' }),
  schema: z.strictObject({
    title: z.string(),
    /** How the person is called in the books, for lists and small spaces */
    name: z.string(),
    /** When it happened, for the order by year */
    year: z.number().int(),
    /** Place and time in words */
    when: z.string(),
    chapter: z.number().int().min(1).max(9),
    /** One sentence that makes you want to open the file */
    line: z.string(),
    /** A typical course with an invented person */
    invented: z.boolean().default(false),
    /** Shows the note on where to find help */
    support: z.boolean().default(false),
    lessons: z.array(z.string()).min(1),
    labs: z.array(z.string()).default([]),
    tests: z.array(test).min(4).max(7),
    /** Buttons of the examination, when "Can" and "Cannot" do not fit */
    words: z.tuple([z.string(), z.string()]).optional(),
    /** Heading of the examination, when there is nobody to examine */
    examine: z.string().optional(),
    where: z.strictObject({
      /** Heading, when the question is not about the place or the cause */
      title: z.string().optional(),
      ask: z.string(),
      options: z.array(z.string()).min(3).max(5),
      answer: z.number().int().min(0),
      say: z.string(),
      /** Parts of the atlas that are damaged, the most important first; empty when the damage is not in the brain */
      parts: z.array(z.string()).default([]),
      side: z.enum(['left', 'right']).optional(),
      /** Turn and tilt of the first view, in degrees */
      look: z.tuple([z.number(), z.number()]).optional(),
      /** Look through the cortex, because not all of the parts can be seen from outside */
      glass: z.boolean().optional(),
    }),
    sources: z.array(z.strictObject({ text: z.string(), url: z.url().optional() })).min(1),
  }),
});

/** The research corner: a short plain piece about one real study. */
const research = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/research' }),
  schema: z.object({
    title: z.string(),
    /** URL segment */
    slug: z.string(),
    /** Where it stands in the list, lowest first */
    order: z.number().int(),
    /** One sentence for the list */
    line: z.string(),
    /** The question the study asked, in the words of somebody who has not read it */
    question: z.string(),
    paper: z.object({
      authors: z.string(),
      year: z.number().int(),
      title: z.string(),
      where: z.string(),
      url: z.url(),
      /** Free to read for everybody */
      open: z.boolean().default(false),
      /** A preprint has not been through peer review yet, and the page says so */
      state: z.enum(['published', 'preprint']).default('published'),
    }),
    /** Lessons of this site that it belongs with */
    lessons: z.array(z.string()).default([]),
    /** Labs that go with it */
    sims: z.array(z.string()).default([]),
    updated: z.coerce.date(),
  }),
});

export const collections = { lessons, atlas, cases, research };
