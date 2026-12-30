import { Marked } from "marked";
import { escapeXml } from "../../server/cards";
import type { PageHead } from "../../server/page-head";
import { SITE_ORIGIN } from "../../server/site";
import type { Drawn } from "./drawn";

// The guides (content/guides/<slug>.md) and the blog's data stories (content/blog/<slug>.md), as HTML.
// A file opens with its page's tags and card, one JSON value a line, between two lines of dashes.

type Section = "guides" | "blog";
type Front = {
  title: string; description: string; ogTitle: string; ogDescription: string; ogImage?: string; twitterCard?: string; jsonLd: string[];
  h1: string; card: string; order: number;
  /** Guides only. */
  blurb: string; lede: string; answer?: string; more: [string, string][];
  /** Data stories only. */
  sub: string; byline: string;
};
type Article = { slug: string; front: Front; body: string };

const FILES = import.meta.glob<string>("../../content/*/*.md", { eager: true, query: "?raw", import: "default" });

function frontOf(lines: string[]): Front {
  const front: Record<string, unknown> = {};
  let list: unknown[] = [];
  for (const line of lines) {
    if (line.startsWith("  - ")) {
      list.push(JSON.parse(line.slice(4)));
      continue;
    }
    const [, key, value] = /^(\w+): ?(.*)$/.exec(line) ?? [];
    if (!key) throw new Error(`Not a line of a page's front matter: ${line}`);
    front[key] = value ? JSON.parse(value) : (list = []);
  }
  return front as Front;
}

function articleOf(file: string, text: string): Article {
  const [, front, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text) ?? [];
  if (!front) throw new Error(`${file} has no front matter.`);
  return { slug: file.replace(/^.*\/|\.md$/g, ""), front: frontOf(front.split("\n")), body };
}

const articlesIn = (section: Section): Article[] =>
  Object.entries(FILES)
    .filter(([file]) => file.includes(`/content/${section}/`))
    .map(([file, text]) => articleOf(file, text))
    .sort((a, b) => a.front.order - b.front.order);

const ARTICLES: Record<Section, Article[]> = { guides: articlesIn("guides"), blog: articlesIn("blog") };

// Links into a page are shared, so a heading's id is its words, as GitHub makes them.
const idOf = (html: string) => html.replace(/<[^>]+>|&[a-z#\d]+;/g, "").toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-");

const markdown = new Marked({
  renderer: {
    heading({ tokens, depth }) {
      const html = this.parser.parseInline(tokens);
      return `<h${depth} id="${idOf(html)}">${html}</h${depth}>\n`;
    },
  },
});

const url = (path: string) => `${SITE_ORIGIN}${path}`;

const stardPanel = `<aside class="stard panel"><div><h2>Keep track of the repos you star</h2></div><div class="actions"><a class="btn main" href="/organize">Check your stars</a><a class="btn star" href="https://github.com/armanckeser/stard">★ Star stard on GitHub</a></div></aside>`;

const headOf = (section: Section, { slug, front }: Article): PageHead => ({
  title: front.title,
  description: front.description,
  path: `/${section}/${slug}/`,
  og: { "og:type": "article", "og:title": front.ogTitle, "og:description": front.ogDescription, "og:url": url(`/${section}/${slug}/`), "og:image": front.ogImage ?? url("/og.jpg") },
  twitterCard: front.twitterCard,
  jsonLd: front.jsonLd,
});

const guideHtml = ({ front, body }: Article) =>
  `<p class="crumb"><a href="/guides/">Guides</a></p><article class="prose"><h1>${escapeXml(front.h1)}</h1>` +
  (front.answer ? `<div class="answer"><p>${front.answer}</p></div>` : "") +
  `<p class="lede">${front.lede}</p>${markdown.parse(body, { async: false })}</article>` +
  `<footer class="more">More guides: ${front.more.map(([href, label]) => `<a href="${href}">${escapeXml(label)}</a>`).join(" · ")}</footer>`;

const storyHtml = ({ slug, front, body }: Article) =>
  `<p class="crumb"><a href="/blog/">Blog</a> / Data story</p><article class="prose" data-post="${slug}"><h1>${escapeXml(front.h1)}</h1>` +
  `<p class="sub">${escapeXml(front.sub)}</p><p class="byline muted">${escapeXml(front.byline)}</p>${markdown.parse(body, { async: false })}</article>` +
  `<h2>More data stories</h2><ul class="related">${ARTICLES.blog.filter((other) => other.slug !== slug).map((other) => `<li><a href="/blog/${other.slug}/">${escapeXml(other.front.h1)}</a></li>`).join("")}</ul>${stardPanel}`;

export function article(section: Section, slug: string): Drawn | undefined {
  const found = ARTICLES[section].find((one) => one.slug === slug);
  return found && { head: headOf(section, found), html: section === "guides" ? guideHtml(found) : storyHtml(found) };
}

const dateOf = ({ front }: Article) => (JSON.parse(front.jsonLd[0]) as { datePublished: string }).datePublished;
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

const INDEXES: Record<Section, () => Drawn> = {
  guides: () => ({
    head: {
      title: "Guides for GitHub stars: organize, export, prune · Stard",
      description: "Short guides for GitHub stars: the 32-List limit, organizing 500+ stars, exporting to JSON or CSV, finding dead repos, and turning stars into Markdown.",
      path: "/guides/",
      og: { "og:title": "Guides for GitHub stars", "og:description": "Organize, export and prune your GitHub stars, with commands you can copy.", "og:url": url("/guides/"), "og:image": url("/og.jpg") },
    },
    html: `<h1>Guides for GitHub stars</h1><ul class="guides">${ARTICLES.guides.map(({ slug, front }) => `<li><a href="/guides/${slug}/">${escapeXml(front.card)}</a><p>${escapeXml(front.blurb)}</p></li>`).join("")}</ul>`,
  }),
  blog: () => ({
    head: {
      title: "Blog · Stard",
      description: "Data stories about GitHub stars, from the star histories of the repos everyone starred in 2026.",
      path: "/blog/",
      og: { "og:title": "Stard blog", "og:image": url("/blog/star-half-life/og.png") },
    },
    html: `<h1>Blog</h1><ul class="related posts">${ARTICLES.blog.map((story) => `<li><a href="/blog/${story.slug}/"><time datetime="${dateOf(story)}">${day(dateOf(story))}</time><b>${escapeXml(story.front.h1)}</b><small>${escapeXml(story.front.card)}</small></a></li>`).join("")}</ul>${stardPanel}`,
  }),
};

export const articleIndex = (section: Section): Drawn => INDEXES[section]();
