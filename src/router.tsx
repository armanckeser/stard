import { createRouter } from "@tanstack/react-router";
import { NoSuchPage } from "./components/no-such-page";
import { focusNewPages, pageFade } from "./lib/moving";
import { routeTree } from "./routeTree.gen";

/** Called by TanStack Start: once in the browser, and once per page while the build draws them. */
export function getRouter() {
  let shown: string | undefined;
  const router = createRouter({
    routeTree,
    // Vite's `base`: "/" normally, "/<repo>/" for a GitHub Pages project site.
    basepath: import.meta.env.BASE_URL,
    // Pages kept in folders (/guides/) end in a slash and the app's screens (/dead) don't; both keep the address they have.
    trailingSlash: "preserve",
    defaultNotFoundComponent: NoSuchPage,
    defaultPendingMinMs: 0,
    // A new page starts at its top, and Back returns to where you were. A filter or a username kept in
    // the address is the same page, so it stays put. <main> is what scrolls, not the document.
    scrollRestoration: ({ location }) => {
      const moved = location.pathname !== shown;
      shown = location.pathname;
      return moved;
    },
    scrollToTopSelectors: ["main"],
    defaultViewTransition: pageFade,
    // Pointing at a link reads its page, so pressing it finds the page there.
    defaultPreload: "intent",
  });
  if (!import.meta.env.SSR) focusNewPages(router);
  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
