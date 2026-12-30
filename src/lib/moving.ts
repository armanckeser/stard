import type { AnyRouter } from "@tanstack/react-router";

/**
 * Puts focus on each new page's heading, unless the page put it somewhere itself, so a keyboard or a screen
 * reader goes on from there. The first page is left as the browser opened it.
 */
export function focusNewPages(router: AnyRouter): void {
  router.subscribe("onRendered", ({ fromLocation, pathChanged }) => {
    if (!fromLocation || !pathChanged) return;
    const main = document.querySelector("main");
    const heading = main?.querySelector("h1");
    if (!heading || main?.querySelector(":focus")) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  });
}
