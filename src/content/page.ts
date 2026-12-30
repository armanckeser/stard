import { createIsomorphicFn } from "@tanstack/react-start";
import { notFound, redirect } from "@tanstack/react-router";
import { SITE_ORIGIN } from "../../server/site";
import type { PageHead } from "../../server/page-head";
import { DEMO } from "@/lib/demo";
import { FIRST_PAGE, wordsIn, type PageWords, type Tags } from "@/lib/page-words";
import { throwOverLimit } from "@/lib/worker-reply";
import { drawnContent } from "./drawn";

// The pages people read: guides, blog posts, alternatives and repos. Each is one HTML file, drawn at
// build time or filled in by the Worker, and that file is the only copy of its words and tags. Moving to
// such a page inside the app reads the same file.

export type ContentPage = { address: string };

// A repo's page has one name with and without a slash at its end.
const keyOf = (address: string) => address.replace(/\/$/, "");
const pages = new Map<string, PageWords>([[keyOf(FIRST_PAGE.address), FIRST_PAGE]]);

export const wordsAt = (address: string): string => pages.get(keyOf(address))?.html ?? "";

/** Keeps a page's words as they are now, for coming back to it. */
export function keepWords(address: string, html: string): void {
  pages.set(keyOf(address), { tags: {}, ...pages.get(keyOf(address)), html });
}

/** A content page's `head`: the tags its file has. */
export const contentHead = ({ loaderData }: { loaderData?: ContentPage }): Tags => (loaderData && pages.get(keyOf(loaderData.address))?.tags) ?? {};

function tagsOf({ title, description, path, og = {}, twitterCard, jsonLd = [] }: PageHead): Tags {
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

/** Leaves the app for an address; nothing after it runs. */
function leaveFor(address: string): Promise<never> {
  window.location.assign(address);
  return new Promise(() => {});
}

async function readPage(address: string): Promise<ContentPage> {
  // Your own copy has none of these pages; the public site does.
  if (!DEMO) return leaveFor(SITE_ORIGIN + address);
  const reply = await fetch(address);
  throwOverLimit(reply);
  // GitHub gave the repo another name, and the page with it.
  const answered = new URL(reply.url || address, window.location.href).pathname;
  if (reply.redirected && keyOf(answered) !== keyOf(address)) throw redirect({ href: answered, replace: true });
  const page = wordsIn(new DOMParser().parseFromString(await reply.text(), "text/html"));
  // An address with no page gets the site's 404.html, which has no words of its own to show.
  if (!page.html && reply.status === 404) throw notFound();
  if (!page.html && !reply.ok) throw new Error(`${address} answered ${reply.status}.`);
  // A copy kept from before the page was the app's: the browser can still show it whole.
  if (!page.html) return leaveFor(address);
  pages.set(keyOf(address), page);
  return { address };
}

/** Reads the page at an address: from the site's own content while the build draws it, from its file in the browser. */
export const contentAt = createIsomorphicFn()
  .server(async (address: string): Promise<ContentPage> => {
    const drawn = await drawnContent(address);
    if (!drawn) throw notFound();
    pages.set(keyOf(address), { html: drawn.html, tags: drawn.head ? tagsOf(drawn.head) : {} });
    return { address };
  })
  .client(readPage);
