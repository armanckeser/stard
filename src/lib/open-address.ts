import type { AnyRouter } from "@tanstack/react-router";

const NO_SUCH_PAGE = "/$";
/** A picture or a data file, which can sit under a page's own address (/alternatives/datadog/signoz.webp). */
const FILE = /\.(webp|png|jpg|svg|json|xml)$/;

/**
 * Whether the app itself has the page at an address. Repo pages are still another site's
 * (site/): only the catch-all matches those, and the browser has to load them, as it does a file.
 */
export function hasPage(router: AnyRouter, pathname: string): boolean {
  if (FILE.test(pathname)) return false;
  const route = router.getMatchedRoutes(pathname)[2];
  return route !== undefined && route.id !== NO_SUCH_PAGE;
}

/** Opens an address of this site: in place when the app has the page, as an ordinary page load when not. */
export function openAddress(router: AnyRouter, address: string): void {
  const { pathname } = new URL(address, window.location.href);
  if (hasPage(router, pathname)) void router.navigate({ href: address });
  else window.location.assign(address);
}
