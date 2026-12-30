import { escapeXml } from "./cards.ts";
import { SITE_ORIGIN } from "./site.ts";

// The head tags search engines and link previews read, for the pages people read. The Worker writes the
// same tags into a repo page it fills in (worker/src/repo-page.ts).

/** Where the frame of a repo page (/repo/_frame/) takes a page's head tags and its content. */
export const FRAME_HEAD = "<!--stard:head-->";
export const FRAME_BODY = "<!--stard:body-->";
/** The names the frame is drawn for. The Worker puts the repo's own in their place, so the app finds the page of the address it is at. */
export const FRAME_OWNER = "stard-owner";
export const FRAME_NAME = "stard-name";
/** The List the frame of a shared List's page (/list/_frame/) is drawn for, in place of its own. */
export const FRAME_LIST = "stard-list";
/** Marks a repo's numbers in a page whose charts the browser draws. */
export const REPO_DATA = "data-repo-numbers";

export type PageHead = {
  title: string;
  description: string;
  /** The page's path, for its canonical link; null asks search engines not to index the page. */
  path: string | null;
  /** Open Graph tags, written in this order. */
  og?: Record<string, string>;
  twitterCard?: string;
  /** JSON-LD blocks, as JSON text. */
  jsonLd?: string[];
};

// No space between the tags: React, taking the page over, stops at any text in the head.
export function headTags({ title, description, path, og = {}, twitterCard, jsonLd = [] }: PageHead): string {
  return [
    `<title>${escapeXml(title)}</title>`,
    `<meta name="description" content="${escapeXml(description)}">`,
    path === null ? `<meta name="robots" content="noindex">` : `<link rel="canonical" href="${escapeXml(SITE_ORIGIN + path)}">`,
    ...Object.entries(og).map(([property, content]) => `<meta property="${escapeXml(property)}" content="${escapeXml(content)}">`),
    ...(twitterCard ? [`<meta name="twitter:card" content="${escapeXml(twitterCard)}">`] : []),
    ...jsonLd.map((data) => `<script type="application/ld+json">${data.replace(/</g, "\\u003c")}</script>`),
  ].join("");
}
