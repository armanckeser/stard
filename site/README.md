# The content pages

Guides and blog posts as static HTML, in the app's own look: its dark tokens, Space Grotesk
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
| Every style | `src/styles/site.css` (blog charts: `src/styles/charts.css`) |
| A guide | `src/content/guides/<slug>.md`, served at `/guides/<slug>/` |
| A blog post | `src/content/blog/<slug>.md`, its charts in `src/charts/posts/<slug>.js`, its data in `public/blog/<slug>/data.json` |
| Images | `public/guides/img/`, `public/blog/<slug>/og.png` |

A page's frontmatter holds every tag search engines and link previews read: `title`,
`description`, `ogTitle`, `ogDescription`, `ogImage`, `twitterCard` and the JSON-LD blocks
in `jsonLd`. The guide index lists guides by `order`, with `card` and `blurb`.

Before a change that moves pages, compare the old and new builds:

```bash
node scripts/site-diff.mjs <old-build> <new-build> /guides/ /blog/
```

It reports any page, head tag, JSON-LD block, sitemap URL, file or sentence the new build lost.
