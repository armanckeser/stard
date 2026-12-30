# One app

Stard had three systems: a Vite app on GitHub Pages, an Astro site, and a Cloudflare Worker that rewrites pages. They are now one app on TanStack Start, deployed together with the Worker. This file holds the decisions and the measurements behind them.

## Decision

- **Pages are drawn at build time.** TanStack Start draws each address to an HTML file. Files are served as static assets, which cost no Worker request.
- **The Worker never renders React.** It takes too long for the Free plan (below). For addresses whose preview depends on the link, it fills tags and words into a file that is already drawn.
- **The Worker keeps numbers, not pages.** Each build names its own scripts, so a page kept for a week would ask for ones that are gone. A repo's numbers are kept; the page around them is the newest build's.
- **The browser draws a repo's charts** when the build has no page for it. The Worker sends the words, the health score and the numbers.
- **A page is drawn for a stranger.** Someone with a saved name, or a link about a person, gets the menu at once and their own page when it is ready (`src/lib/drawn.tsx`).
- **The browser starts the router, not Start's client,** which also carries code for server functions this app has none of (about 14 KB).
- **`@cloudflare/vite-plugin` is not needed.** Nothing from Start runs in the Worker, so `wrangler` deploys the existing Worker with a folder of files.

## Measurements (2026-12-29)

CPU is JavaScript time in workerd on an M-series Mac, from V8's profiler. "First" is the first request in a new isolate. Cloudflare's machines differ, so read these as sizes, not promises. The Free plan allows 10 ms.

| Work in the Worker | First | Warm |
|---|---|---|
| Start renders `/finds` (layout only) | 24 ms | 2.7 ms |
| Start renders `/organize` (layout only) | 39 ms | 5.9 ms |
| Tags filled into `/finds?user=` | 5.3 ms | 1.4 ms |
| Tags filled into `/battle?a=&b=` | 3.7 ms | 0.8 ms |
| Tags and words filled into `/wrapped/<login>`, stats cached | 5.4 ms | 1.6 ms |
| `/repo/<owner>/<name>` in no cache, read from GitHub | 7 to 8 ms (was 12.7 ms) | 1.0 ms |
| `/repo/<owner>/<name>` or `/repo` as built | 1.6 to 2.2 ms | |
| PNG cards, uncached (today's code, unchanged) | 110 to 133 ms | 0.4 to 0.5 ms cached |

**Over the limit today:** the PNG cards.

The `/repo` rows leave out time spent waiting for the network, which the earlier rows partly count: the old page measured 16 to 29 ms the first way and 12.7 ms this way.

Options for the PNG cards, none chosen:

| Option | What it costs |
|---|---|
| Leave them | Nothing now. Each new card is over the limit; they do work in production today. |
| Draw them in the visitor's browser and upload | A store for the pictures, and a check that a picture is what it claims. Link previews still need one before anyone opens the page. |
| Build ahead for known names | Works for examples only; anyone can ask for a card. |
| One fixed picture per page kind | No drawing at all. Previews stop showing the person. |
| Workers Paid | $5 a month. No code changes. |

The profiler leaves out time outside JavaScript. The whole workerd process, sockets included, used a median of 7.9 ms for `/finds?user=`, 9.3 ms for `/battle` and 15.0 ms for `/wrapped/<login>` on a first request, 3 runs each. An empty 404 used 7.0 ms.

| Question | Answer |
|---|---|
| Does the route tree boot under Start? | Yes, in workerd and in Node, with the screens at `ssr: false`. `src/routes/index.tsx` and `src/lib/session.ts` read `window` on import; both are fixed. |
| When a first visit sees and can use a page | The table below. |
| First paint of a guide, post or alternative, slow phone, HTTP/2, 5 runs | Guide: Astro 0.49 s, app 0.38 s. Post: Astro 0.47 s, app 0.37 s. Alternative: Astro 0.49 s, app 0.39 s. They carry their styles in the page; the app's screens link to theirs, because carrying them made `/organize` work 0.25 s later. |
| First paint of a repo's page, same phone | Built: before 0.44 s, now 0.34 s. Filled in by the Worker: before 0.45 s, now 0.39 s with the health score; its charts follow at 2.1 s on that phone, 0.07 s on a fast one. |
| Press to new page, desktop, 80 ms network, 5 runs | Guides 154 ms before, 81 ms now; Alternatives 129 and 49. Reading ahead saves the trip. Measured with a fade that is gone since; it added about 20 ms. A slow phone's first press is 25 ms later than before, since a tap gives no time to read ahead. |
| Build | about 7 s for the public site with 1,000 repo pages, 244 MB (each page carries its styles; 46 KB sent) |
| Files | about 1,300 with guides, alternatives and 1,000 repo pages; the limit is 20,000 |
| Does the drawn page match what the browser draws? | Yes on 13 addresses. `/?user=` is redrawn once (React error 418): its file is Home and the page is the stars table. The script in the head hides the file until then, so nothing shows. |
| npx and self-host builds | one `index.html` each, from Start's SPA mode |

Slow phone profile (1.6 Mbps, 150 ms, 4x CPU, HTTP/2), median of 5 runs. "Seen" is the username box, Home's heading or the first repo row. "Works" is when React has attached.

| Page | Seen, before | Seen, after | Works, before | Works, after |
|---|---|---|---|---|
| `/dead` | 2.08 s | 0.61 s | 2.08 s | 1.95 s |
| `/finds` | 2.01 s | 0.61 s | 2.01 s | 1.98 s |
| `/hub` | 1.24 s (bare text) | 0.63 s | 2.10 s | 1.83 s |
| `/organize` | 3.79 s | 0.62 s | 3.79 s | 3.78 s |

A box can be typed in and sent before React attaches: the form is a plain one, and what was typed is kept.

## Worker requests per page load

Requests the page's own script makes to `/api/*` stay as they are. "Now" was checked with `wrangler dev` on a folder of test files.

| Address | Before | Now |
|---|---|---|
| `/hub`, `/organize`, `/dead`, `/explore`, `/play`, `/compose` | 0 | 0 |
| `/guides/*`, `/blog/*`, `/alternatives/*` | 0 | 0 |
| `/repo`, a built `/repo/<owner>/<name>` | 1 | 0 |
| `/wrapped` | 1 | 1 (it also moves old `?user=` links) |
| `/repo/<owner>/<name>` not built, `/wrapped/<login>`, `/list/<id>` | 1 | 1 |
| `/finds`, `/run`, `/battle`, `/team` | 1 | 1 |
| A wrong address | 0 | 1, or 0 where a folder has its own `404.html` or `_redirects` names it |

Cloudflare picks the Worker by path, never by query, so `/finds` runs it with or without `?user=`.

## When the 100,000 requests a day run out

- Files keep being served: guides, repo pages, Home, Stars.
- Opening `/finds`, `/run`, `/battle` or `/team` directly shows Cloudflare's own "temporarily rate limited" page (status 429). Moving to them inside the app still works, because no page is requested.
- `/api/*` answers 429 with HTML. Every screen that asks says "Stard is over today's limit. Works again at 7:00 PM.", in the visitor's own time (`src/lib/worker-reply.ts`). The npx and self-hosted copies can't tell it from a lost connection: Cloudflare's page doesn't let another site read it.

## Steps

1. The app is built with Start, one file per address. Home, `/dead`, `/finds`, `/organize`, `/wrapped` and `/play` hold their real screen; the rest hold the menu. **Done.**
2. Guides and blog are pages of the app (`content/`, `src/content/`). **Done.**
3. Alternatives are pages of the app (`scripts/alternatives/` writes them, `src/content/alternatives.ts` draws them), and Discover opens them. **Done.**
4. `/repo`: 1,000 built (`src/content/repos.ts`), the rest filled in by the Worker (`worker/src/repo-page.ts`). `site/` is gone. **Done.**
5. A plain message for 429. **Done.**
6. Moving between pages (`src/lib/moving.ts`): the page changes at once and the menu stays (a fade was tried and taken out: it flickered); focus goes to the new heading; pointing at a link reads its page. **Done.**
7. A loading shape in the HTML (`src/components/page-shape.tsx`) for returning visitors, links about a person and the screens a file can't hold. A shared List has a file of its own, drawn once for all of them (`worker/src/list-page.ts`). **Done.**
8. One deploy for files and Worker, on the same domain with the same DNS (`docs/MOVE-THE-DOMAIN.md`). **Done 2026-12-29.** GitHub Pages stays behind as the way back until 2027-01-12.
