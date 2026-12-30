import { alternativesPages } from "../../scripts/alternatives/pages";
import { escapeXml } from "../../server/cards";
import { SITE_ORIGIN } from "../../server/site";
import { REPO_HEALTH_CSS } from "../../server/repo-health";
import type { Drawn } from "./drawn";

// The alternatives pages, which scripts/alternatives/ writes from GitHub's numbers, inside the app's layout.

const PAGES = new Map(alternativesPages().pages.map((page) => [page.path, page]));

export function alternatives(address: string): Drawn | undefined {
  const page = PAGES.get(address);
  if (!page) return undefined;
  const { path, title, description, ogTitle, h1, group, html, jsonLd } = page;
  return {
    head: {
      title, description, path, jsonLd: [jsonLd],
      og: { "og:type": "website", "og:title": ogTitle, "og:description": description, "og:url": SITE_ORIGIN + path, "og:image": `${SITE_ORIGIN}/og.jpg` },
    },
    // The health block's styles are the Worker's too (worker/src/repo-page.ts), so they come with the block.
    html: `<style>.content{${REPO_HEALTH_CSS}}</style>${group ? `<p class="crumb"><a href="/alternatives/">Alternatives</a> / ${escapeXml(group)}</p>` : ""}<h1>${escapeXml(h1)}</h1>${html}`,
  };
}
