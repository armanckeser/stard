import { MINUTE, cacheKeyFor, readThrough, type CacheDeps } from "./edge-cache.ts";

// The site's files, as the build drew them. The Worker carries them itself once wrangler.toml gives it
// [assets]; until then they are on the static host behind it, which a fetch from here to the zone reaches.

/** Reads a file of the site by its address. One it doesn't have answers 404, with the page for any wrong address. */
export type Site = (address: Request | URL) => Promise<Response>;

const NO_SUCH_PAGE = "/404.html";
/** The Worker's own files go by the address of the page they are: /dead for dead.html, /guides/ for guides/index.html. */
const pageOf = (pathname: string) => pathname.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");

export function siteOf(files: { fetch: Site } | undefined): Site {
  if (!files) return (address) => fetch(address);
  const read = (url: URL) => files.fetch(new URL(pageOf(url.pathname), url.origin));
  return async (address) => {
    const reply = address instanceof Request ? await files.fetch(address) : await read(address);
    if (reply.status !== 404) return reply;
    const page = await read(new URL(NO_SUCH_PAGE, address instanceof Request ? address.url : address));
    return new Response(page.body, { status: 404, headers: page.headers });
  };
}

const HOLD = { fresh: 5 * MINUTE, keep: 5 * MINUTE };

/** `site`, asked for each file at most once in 5 minutes per data center. No longer: the next build names other scripts. */
export const heldSite = (site: Site, deps: CacheDeps): Site => (address) => readThrough(cacheKeyFor(new URL(address instanceof Request ? address.url : address), false), () => site(address), HOLD, deps);
