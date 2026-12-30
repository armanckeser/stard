import type { AnyRouter } from "@tanstack/react-router";

const NO_SUCH_PAGE = "/$";
const REPO = "/repo/$owner/$name";
/** A picture or a data file, which can sit under a page's own address (/alternatives/datadog/signoz.webp). */
const FILE = /\.(webp|png|jpg|svg|json|xml)$/;

/**
 * Whether the app has a page at an address. The browser has to load a file's. A repo's name can end like
 * one (vercel/next.js, vega/schema.json), and no file has an address of that shape, so that is a page.
 */
export function hasPage(router: AnyRouter, pathname: string): boolean {
  const route = router.getMatchedRoutes(pathname)[2];
  if (route === undefined || route.id === NO_SUCH_PAGE) return false;
  return route.id === REPO || !FILE.test(pathname);
}

/** Whether pointing at a link to a page may read it. The Worker answers for a repo's, and it can answer only so often a day. */
export const readAhead = (pathname: string): "intent" | false => (/^\/repo(\/|$)/.test(pathname) ? false : "intent");

/** Opens an address of this site: in place when the app has the page, as an ordinary page load when not. */
export function openAddress(router: AnyRouter, address: string): void {
  const { pathname } = new URL(address, window.location.href);
  if (hasPage(router, pathname)) void router.navigate({ href: address });
  else window.location.assign(address);
}
