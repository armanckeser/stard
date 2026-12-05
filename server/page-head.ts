import { escapeXml } from "./cards.ts";
import { SITE_ORIGIN } from "./site.ts";

// The head tags search engines and link previews read, for the site's content pages: written
// at build time by site/ (BaseLayout.astro) and per request by the Worker's /repo pages, so a
// page has the same tags whichever of the two draws it.

/** Where a frame page (site/src/pages/repo/_frame.astro) takes a page's head tags and its content. */
export const FRAME_HEAD = "<!--stard:head-->";
export const FRAME_BODY = "<!--stard:body-->";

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

export function headTags({ title, description, path, og = {}, twitterCard, jsonLd = [] }: PageHead): string {
  return [
    `<title>${escapeXml(title)}</title>`,
    `<meta name="description" content="${escapeXml(description)}">`,
    path === null ? `<meta name="robots" content="noindex">` : `<link rel="canonical" href="${escapeXml(SITE_ORIGIN + path)}">`,
    ...Object.entries(og).map(([property, content]) => `<meta property="${escapeXml(property)}" content="${escapeXml(content)}">`),
    ...(twitterCard ? [`<meta name="twitter:card" content="${escapeXml(twitterCard)}">`] : []),
    ...jsonLd.map((data) => `<script type="application/ld+json">${data.replace(/</g, "\\u003c")}</script>`),
  ].join("\n");
}
