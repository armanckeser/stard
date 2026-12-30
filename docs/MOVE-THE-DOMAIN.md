# Moving stard.armanckeser.com to one deploy

Today GitHub Pages holds the site's files and a Cloudflare Worker stands in front of some addresses. After this, the Worker carries the files too. **The DNS does not change.** The Worker takes the route `stard.armanckeser.com/*`, so GitHub Pages is still behind it and is never asked. That is what makes the way back short.

## What it brings

| | Today | After |
|---|---|---|
| A release | the Worker is live about 10 minutes before the pages it fills | both at once |
| Worker requests for `/repo` and a built `/repo/<owner>/<name>` | 1 each | 0 |
| `/repo` pages when the day's 100,000 requests are used up | fail | the 1,000 built ones keep working |
| Scripts and styles on a second visit | asked for again after 10 minutes | kept for good |

Everything fits the Free plan: about 1,340 files of 20,000 allowed, the largest under 1 MB of 25 MB. Files cost no Worker requests.

## Before (about 10 minutes, changes nothing for visitors)

1. **Redirect rule for the old address.** In the Cloudflare dashboard: armanckeser.com, Rules, Redirect Rules, Create.
   - When: `http.host eq "stars-demo.armanckeser.com" and not starts_with(http.request.uri.path, "/api/")`
   - Then: Dynamic, `concat("https://stard.armanckeser.com", http.request.uri.path)`, 301, preserve query string.

   The Worker does this redirect now. Once it carries files, a file is sent before the Worker is asked, so the old address would show the site instead of moving on.
2. **Write down what the site says now.**
   ```bash
   node scripts/check-addresses.mjs https://stard.armanckeser.com --save before.json
   ```
   It reads about 1,100 addresses, about 1,000 of them from the Worker: 1% of a day.

## The move

3. Merge the pull request. "Deploy the site and its Worker" builds and deploys, in about 4 minutes. Visitors see no gap: the old set-up answers until the new version is live.

## After (about 5 minutes)

4. ```bash
   node scripts/check-addresses.mjs https://stard.armanckeser.com --against before.json
   ```
   Expect 0 failed and 0 that say something else. A repo that was renamed or entered the top 1,000 since step 2 may show up.
5. In a browser: open Home, a repo, a shared List and a battle link. Then `curl -I https://stars-demo.armanckeser.com/hub` answers 301.
6. In the dashboard, Workers, `stars-demo-lists`, Settings, Domains & Routes: only the two `/*` routes should be there. Older ones may stay when the deploy token is limited to one zone. They do no harm; delete them.

## The way back

Any of these, at any time. GitHub Pages keeps deploying every day (`pages.yml`), so it is never behind.

| | How | Takes |
|---|---|---|
| Undo | Revert the pull request and merge the revert | about 5 minutes |
| By hand | On a checkout from before it: `cd worker && npx wrangler deploy` | about 1 minute |

Then look at step 6's list: if `stard.armanckeser.com/*` is still there, delete it. The site works with it, but each file would count as a Worker request. Leave the redirect rule; it does what the Worker did.

## Two weeks later

Delete `pages.yml`, turn Pages off in the repository's settings, and point the DNS record of `stard` at `192.0.2.1` (proxied), an address that goes nowhere. Until then every release builds the site twice, about 4 minutes of free Actions time.
