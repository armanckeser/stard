# The content pages

Guides, blog posts, the /alternatives/ pages and the most-starred repos' /repo pages as static HTML, in the app's own look: its dark tokens, Space Grotesk
with Clash Display titles, and the app's sidebar. An Astro build of its own, next to the
Vite app; the Pages workflow copies `site/dist/` over the app's `dist/`.

```bash
npm ci --prefix site
npm run build --prefix site     # into site/dist
npm run dev --prefix site       # http://localhost:4321
```

| What | Where |
|---|---|
| The page frame: head tags, sidebar, footer | `src/layouts/BaseLayout.astro` |
| Every style | `src/styles/site.css` (blog charts: `charts.css`; alternatives: `alternatives.css`) |
| A guide | `src/content/guides/<slug>.md`, served at `/guides/<slug>/` |
| A blog post | `src/content/blog/<slug>.md`, its charts in `src/charts/posts/<slug>.js`, its data in `public/blog/<slug>/data.json` |
| The /alternatives/ pages | `src/pages/alternatives/[...path].astro`, drawn by `scripts/alternatives/pages.ts` from `catalog.ts` and `facts.json` (refreshed by `refresh.ts` on each Pages build); their sitemaps are `src/pages/sitemap-alternatives.xml.ts` and `sitemap-top.xml.ts` |
| The /repo pages | `src/pages/repo/[owner]/[name].astro` for the 1,000 most-starred repos the Worker keeps in D1, read before the build by `scripts/repo-pages-data.ts` into `src/data/repos.json` (no file, no repo pages); drawn by `repoView` in `worker/src/repo-page.ts`, which draws every other repo on request into the frame `src/pages/repo/[frame].astro` (`/repo/_frame/`) |
| Images | `public/guides/img/`, `public/blog/<slug>/og.png` |

A page's frontmatter holds every tag search engines and link previews read: `title`,
`description`, `ogTitle`, `ogDescription`, `ogImage`, `twitterCard` and the JSON-LD blocks
in `jsonLd`. The guide index lists guides by `order`, with `card` and `blurb`.

Before a change that moves pages, compare the old and new builds:

```bash
node scripts/site-diff.mjs <old-build> <new-build> /guides/ /blog/
```

It reports any page, head tag, JSON-LD block, sitemap URL, file or sentence the new build lost.
