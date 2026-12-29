# One app

Stard is being moved from three systems (this Vite app on GitHub Pages, an Astro site in `site/`, a Cloudflare Worker that rewrites pages) to one app on TanStack Start. This file holds the measurements behind the plan and what is left.

## Decision

- **Pages are drawn at build time.** TanStack Start draws each address to an HTML file. Files are served as static assets, which cost no Worker request.
- **The Worker never renders React.** It takes too long for the Free plan (below). For addresses whose preview depends on the link, it fills tags and words into a file that is already drawn.
- **`@cloudflare/vite-plugin` is not needed.** Nothing from Start runs in the Worker, so `wrangler` deploys the existing Worker with a folder of files.

## Measurements (2026-12-29)

CPU is JavaScript time in workerd on an M-series Mac, from V8's profiler. "First" is the first request in a new isolate. Cloudflare's machines differ, so read these as sizes, not promises. The Free plan allows 10 ms.

| Work in the Worker | First | Warm |
|---|---|---|
| Start renders `/finds` (layout only) | 24 ms | 2.7 ms |
| Start renders `/organize` (layout only) | 39 ms | 5.9 ms |
| Tags filled into `/finds?user=` | 3.5 ms | 0.7 ms |
| Tags filled into `/battle?a=&b=` | 3.7 ms | 0.8 ms |
| Tags and words filled into `/wrapped/<login>`, stats cached | 5.5 ms | 1.2 ms |
| `/repo/<owner>/<name>` from the edge cache (today's code) | 4.8 ms | 0.6 ms |
| PNG cards, uncached (today's code, unchanged) | 110 to 133 ms | 0.4 to 0.5 ms cached |

**Over the limit today:** the PNG cards, and drawing a `/repo` page that is in no cache (16 to 29 ms on four repos, first request).

The profiler leaves out time outside JavaScript. The whole workerd process, sockets included, used a median of 7.9 ms for `/finds?user=`, 9.3 ms for `/battle` and 15.0 ms for `/wrapped/<login>` on a first request, 3 runs each. An empty 404 used 7.0 ms.

| Question | Answer |
|---|---|
| Does the route tree boot under Start? | Yes, in workerd and in Node, with the screens at `ssr: false`. `src/routes/index.tsx` and `src/lib/session.ts` read `window` on import; both are fixed. |
| First paint, slow phone profile | About 1,020 ms before, 600 ms after. After, it is the menu alone: the page area is blank until the screen loads. |
| Username box on screen, same profile | `/dead` 2,538 ms before, 2,835 ms after. `/finds` 2,427 ms before, 2,528 ms after. **Slower.** To fix: draw the screens themselves at build time, not only the menu. |
| First paint of a guide, same profile | Astro 440 ms, Start 628 ms, Start with its CSS inline 528 ms. To fix before the guides move. |
| Build | about 4 s for the public site's app |
| Files | about 1,300 expected with guides, alternatives and 1,000 repo pages; the limit is 20,000 |
| Does the drawn page match what the browser draws? | Yes on 10 addresses, cold and from cache. A wrong address is redrawn once on a cold load (React error 418), with no visible effect. |
| npx and self-host builds | one `index.html` each, from Start's SPA mode |

## Worker requests per page load

Requests the page's own script makes to `/api/*` stay as they are. "After" was checked with `wrangler dev` on a folder of test files.

| Address | Today | After |
|---|---|---|
| `/hub`, `/organize`, `/dead`, `/explore`, `/play`, `/compose` | 0 | 0 |
| `/guides/*`, `/blog/*`, `/alternatives/*` | 0 | 0 |
| `/repo`, a built `/repo/<owner>/<name>`, `/wrapped` | 1 | 0 |
| `/repo/<owner>/<name>` not built, `/wrapped/<login>`, `/list/<id>` | 1 | 1 |
| `/finds`, `/run`, `/battle`, `/team` | 1 | 1 |
| A wrong address | 0 | 1, or 0 where a folder has its own `404.html` or `_redirects` names it |

Cloudflare picks the Worker by path, never by query, so `/finds` runs it with or without `?user=`.

## When the 100,000 requests a day run out

- Files keep being served: guides, repo pages, Home, Stars.
- Opening `/finds`, `/run`, `/battle` or `/team` directly shows Cloudflare's own "temporarily rate limited" page (status 429). Moving to them inside the app still works, because no page is requested.
- `/api/*` answers 429 with HTML. The app has to turn that into a plain message; that is not done yet.

## Steps

1. The app is built with Start, one file per address. **Done.**
2. Guides and blog move from `site/` into the app. First fix their first paint.
3. Alternatives.
4. `/repo`: 1,000 built, the rest filled in by the Worker.
5. Remaining preview words, and a plain message for 429.
6. Moving between pages: crossfade, focus, scroll, preload.
7. One deploy for files and Worker, then the domain. The domain needs the owner's yes.
