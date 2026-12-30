import type { AnyRouteMatch } from "@tanstack/react-router";
import { CONTENT } from "../../server/previews";

// The words and tags of the page a visit started on, as the build or the Worker wrote them. Read once,
// before React takes the page over, so they are never sent a second time as data.

export type Tags = Partial<Pick<AnyRouteMatch, "meta" | "links">> & { scripts?: AnyRouteMatch["headScripts"] };
export type PageWords = { html: string; tags: Tags };

/** What a page is to the app: its words, and what it tells search engines and link previews. */
export function wordsIn(page: Document): PageWords {
  const valuesOf = (selector: string, attribute: string) =>
    [...page.head.querySelectorAll(selector)].map((tag) => ({ [attribute]: tag.getAttribute(attribute)!, content: tag.getAttribute("content") ?? "" }));
  const canonical = page.head.querySelector('link[rel="canonical"]')?.getAttribute("href");
  return {
    html: page.querySelector(`[${CONTENT}]`)?.innerHTML ?? "",
    tags: {
      meta: [{ title: page.title }, ...valuesOf('meta[name="description"],meta[name="robots"],meta[name="twitter:card"]', "name"), ...valuesOf('meta[property^="og:"]', "property")],
      links: canonical ? [{ rel: "canonical", href: canonical }] : [],
      scripts: [...page.head.querySelectorAll('script[type="application/ld+json"]')].map((script) => ({ type: "application/ld+json", children: script.textContent ?? "" })),
    },
  };
}

export const FIRST_PAGE: PageWords & { address: string } = import.meta.env.SSR
  ? { address: "", html: "", tags: {} }
  : { address: window.location.pathname, ...wordsIn(document) };
