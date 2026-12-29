import { createRouter } from "@tanstack/react-router";
import { PageText } from "./components/page-text";
import { routeTree } from "./routeTree.gen";

/** Called by TanStack Start: once in the browser, and once per page while the build draws them. */
export function getRouter() {
  return createRouter({
    routeTree,
    // Vite's `base`: "/" normally, "/<repo>/" for a GitHub Pages project site.
    basepath: import.meta.env.BASE_URL,
    // Pages kept in folders (/guides/) end in a slash and the app's screens (/dead) don't; both keep the address they have.
    trailingSlash: "preserve",
    defaultPendingComponent: PageText,
    // The words give way as soon as the screen is ready.
    defaultPendingMinMs: 0,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
