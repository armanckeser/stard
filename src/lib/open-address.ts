import type { AnyRouter } from "@tanstack/react-router";

const NO_SUCH_PAGE = "/$";

/**
 * Whether the app has a page at an address. Only the catch-all matches a file's (a post's data, a
 * picture), and the browser has to load those.
 */
export function hasPage(router: AnyRouter, pathname: string): boolean {
  const route = router.getMatchedRoutes(pathname)[2];
  return route !== undefined && route.id !== NO_SUCH_PAGE;
}

/** Opens an address of this site: in place when the app has the page, as an ordinary page load when not. */
export function openAddress(router: AnyRouter, address: string): void {
  const { pathname } = new URL(address, window.location.href);
  if (hasPage(router, pathname)) void router.navigate({ href: address });
  else window.location.assign(address);
}
