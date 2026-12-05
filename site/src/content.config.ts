import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Every head tag a page had before the move, kept as data: title, description, Open Graph and JSON-LD.
const head = {
  title: z.string(),
  description: z.string(),
  ogTitle: z.string(),
  ogDescription: z.string(),
  ogImage: z.string().optional(),
  twitterCard: z.string().optional(),
  jsonLd: z.array(z.string()),
  h1: z.string(),
};

const guides = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/guides" }),
  schema: z.object({
    ...head,
    order: z.number(),
    card: z.string(),
    blurb: z.string(),
    answer: z.string().optional(),
    lede: z.string(),
    more: z.array(z.tuple([z.string(), z.string()])),
  }),
});

const blog = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/blog" }),
  schema: z.object({ ...head, sub: z.string(), byline: z.string(), card: z.string(), order: z.number() }),
});

export const collections = { guides, blog };
