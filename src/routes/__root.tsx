import { createRootRoute, HeadContent, Outlet, Scripts, useHydrated, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { Panel, PhoneFoot, PhonePanel, PhoneTabs, Rail } from "@/components/navigation";
import { whereIs } from "../lib/navigation";
import { FRONT_TAGS } from "../lib/page-heads";
import css from "../index.css?url";

const DISPLAY_FONT = "https://api.fontshare.com/v2/css?f[]=clash-display@500,600,700&display=swap";
// Titles wait for no font: the stylesheet is read as a print one, which holds nothing back, then switched on.
const SHOW_DISPLAY_FONT = `document.head.append(Object.assign(document.createElement("link"),{rel:"stylesheet",media:"print",href:${JSON.stringify(DISPLAY_FONT)},onload(){this.media="all"}}))`;

export const Route = createRootRoute({
  // Drawn at build time, so the first paint already has the navigation.
  ssr: true,
  head: ({ matches }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" },
      { name: "theme-color", content: "#0a0a0a" },
      { name: "color-scheme", content: "dark" },
      // The page for an address with no file of its own is drawn as this layout alone, so it is named here.
      ...(matches.some(({ routeId }) => String(routeId) === "/list/$listId") ? FRONT_TAGS : []),
    ],
    links: [
      { rel: "stylesheet", href: css },
      { rel: "icon", type: "image/svg+xml", href: `${import.meta.env.BASE_URL}favicon.svg` },
      { rel: "apple-touch-icon", href: `${import.meta.env.BASE_URL}apple-touch-icon.png` },
    ],
    scripts: [{ children: SHOW_DISPLAY_FONT }],
  }),
  shellComponent: Document,
  component: RootLayout,
});

const DRAWN = import.meta.env.SSR;

/**
 * The address to draw the navigation for. One page can be served at several addresses (404.html for every
 * List), so the first render repeats what the page was drawn at, and the real address follows at once.
 */
function useAddress(): string {
  const address = useRouterState({ select: (state) => state.location.pathname });
  const hydrated = useHydrated();
  return DRAWN || hydrated ? address : (document.documentElement.dataset.drawnAt ?? address);
}

function Document({ children }: { children: ReactNode }) {
  const address = useRouterState({ select: (state) => state.location.pathname });
  return (
    <html lang="en" className="dark" data-drawn-at={DRAWN ? address : undefined} suppressHydrationWarning>
      <head><HeadContent /></head>
      <body>
        {children}
        {/* The app is dark only (class="dark" on <html>); Sonner defaults to light. Top,
            so it doesn't cover the bulk-action bar at the bottom on phones. */}
        <Toaster theme="dark" position="top-center" richColors closeButton />
        <Scripts />
      </body>
    </html>
  );
}

function RootLayout() {
  const pathname = useAddress();
  const at = whereIs(pathname);

  // A game fills everything beside the rail, and on a phone the whole screen (docs/GAME-UI.md §1), where it has its own way out.
  if (pathname === "/run" || pathname === "/team") {
    return (
      <div className="flex h-dvh overflow-hidden bg-[#080b0f] text-foreground">
        <Rail at={at} className="game-rail" />
        <div className="min-w-0 flex-1"><Outlet /></div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground md:flex-row">
      <Rail at={at} />
      <Panel at={at} pathname={pathname} />
      <main className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-4 pt-[calc(env(safe-area-inset-top,0px)+1rem)] md:p-6">
        <PhonePanel at={at} pathname={pathname} />
        <Outlet />
        {at?.job.id === "home" && <PhoneFoot />}
      </main>
      <PhoneTabs at={at} />
    </div>
  );
}
