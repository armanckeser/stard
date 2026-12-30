# stard.armanckeser.com is one deploy

Since 2026-12-29 the Cloudflare Worker `stars-demo-lists` carries the site's files as well as its own addresses (#300). GitHub Pages held the files before. **The DNS did not change:** the Worker has the route `stard.armanckeser.com/*`, so GitHub Pages is still behind it and is never asked. That is what makes the way back short.

"Deploy the site and its Worker" (`worker.yml`) builds and deploys on every merge to `main` and once a day, in about 4 minutes.

## The old address

A redirect rule in Cloudflare (armanckeser.com, Rules, Redirect Rules, "stars-demo moves to stard") sends `stars-demo.armanckeser.com` to the same path here, except `/api/`. The Worker can't do it: a file is sent before the Worker is asked.

## Checking a big change

```bash
node scripts/check-addresses.mjs https://stard.armanckeser.com --save before.json
# deploy, then:
node scripts/check-addresses.mjs https://stard.armanckeser.com --against before.json
```

It reads about 1,100 addresses. Expect 0 failed and 0 that say something else. A repo that was renamed or that entered or left the top 1,000 may show up. The move itself: 1,110 addresses, 0 failed, 0 different, and no gap while asking about once a second.

## The way back

Any of these, at any time. GitHub Pages keeps deploying every day (`pages.yml`), so it is never behind.

| | How | Takes |
|---|---|---|
| Undo | Revert #300 and merge the revert | about 5 minutes |
| By hand | On a checkout from before it: `cd worker && npx wrangler deploy` | about 1 minute |

Then open the Cloudflare dashboard, armanckeser.com, Workers Routes: if `stard.armanckeser.com/*` is still there, delete it. The site works with it, but each file would count as a Worker request. Leave the redirect rule; it does what the Worker did.

## From 2027-01-12

Delete `pages.yml`, turn Pages off in the repository's settings, and point the DNS record of `stard` at `192.0.2.1` (proxied), an address that goes nowhere. Until then every release builds the site twice, about 4 minutes of free Actions time.
