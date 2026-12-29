import { createIsomorphicFn } from "@tanstack/react-start";
import type { AnyRouteMatch } from "@tanstack/react-router";
import { SITE_ORIGIN } from "../../server/site";
import type { PageHead } from "../../server/page-head";
import { PAGE_TEXT } from "../../server/previews";
import { DEMO } from "@/lib/demo";
import { FIRST_PAGE } from "@/lib/page-words";
import { drawnContent } from "./drawn";

// The pages people read: guides, blog posts, alternatives and repos. Each is one HTML file, drawn at
// build time or filled in by the Worker, and that file is the only copy of its words. Moving to such a
// page inside the app reads the same file and takes the words and tags out of it.

/** A page's tags travel with the page; its words stay in the document, so they are never sent twice. */
type Tags = Pick<AnyRouteMatch, "meta" | "links"> & { scripts?: AnyRouteMatch["headScripts"] };
export type ContentPage = { address: string; tags: Tags };

const words = new Map([[FIRST_PAGE.address, FIRST_PAGE.html]]);

export const wordsAt = (address: string): string => words.get(address) ?? "";

export function tagsOf({ title, description, path, og = {}, twitterCard, jsonLd = [] }: PageHead): Tags {
  return {
    meta: [
      { title },
      { name: "description", content: description },
      ...(path === null ? [{ name: "robots", content: "noindex" }] : []),
      ...Object.entries(og).map(([property, content]) => ({ property, content })),
      ...(twitterCard ? [{ name: "twitter:card", content: twitterCard }] : []),
    ],
    links: path === null ? [] : [{ rel: "canonical", href: SITE_ORIGIN + path }],
    scripts: jsonLd.map((data) => ({ type: "application/ld+json", children: data.replace(/</g, "\\u003c") })),
  };
}

/** The page someone asked for doesn't exist. */
export class NoSuchPage extends Error {}

async function readPage(address: string): Promise<ContentPage> {
  if (!DEMO) {
    // Your own copy has none of these pages; the public site does.
    window.location.replace(SITE_ORIGIN + address);
    return new Promise(() => {});
  }
  const reply = await fetch(address);
  const page = new DOMParser().parseFromString(await reply.text(), "text/html");
  const text = page.querySelector(`[${PAGE_TEXT}]`);
  if (!text || (!reply.ok && reply.status !== 404)) throw new Error("The page didn't load. Try again in a minute.");
  words.set(address, text.innerHTML);
  const content = (selector: string) => page.querySelector(selector)?.getAttribute("content") ?? "";
  const canonical = page.querySelector('link[rel="canonical"]')?.getAttribute("href");
  return { address, tags: { meta: [{ title: page.title }, { name: "description", content: content('meta[name="description"]') }], links: canonical ? [{ rel: "canonical", href: canonical }] : [] } };
}

/** Reads the page at an address: from the site's own content while the build draws it, from its file in the browser. */
export const contentAt = createIsomorphicFn()
  .server(async (address: string): Promise<ContentPage> => {
    const drawn = await drawnContent(address);
    if (!drawn) throw new NoSuchPage(address);
    words.set(address, drawn.html);
    return { address, tags: tagsOf(drawn.head) };
  })
  .client(readPage);
