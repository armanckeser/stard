import { createRootRoute, HeadContent, Outlet, Scripts, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { Panel, PhoneFoot, PhonePanel, PhoneTabs, Rail } from "@/components/navigation";
import { PageShape } from "@/components/page-shape";
import { PageText } from "@/components/page-text";
import { MARK_VISIT, useDrawn } from "../lib/drawn";
import { KEEP_EARLY_NAME } from "../lib/visitor";
import { whereIs } from "../lib/navigation";
import { FRONT_TAGS } from "../lib/page-heads";
import "../index.css";

const DISPLAY_FONT = "https://api.fontshare.com/v2/css?f[]=clash-display@500,600,700&display=swap";
// Titles wait for no font: the stylesheet is read as a print one, which holds nothing back, then switched on.
const SHOW_DISPLAY_FONT = `document.head.append(Object.assign(document.createElement("link"),{rel:"stylesheet",media:"print",href:${JSON.stringify(DISPLAY_FONT)},onload(){this.media="all"}}))`;

// The router puts the head's scripts in again when the page changes. By then the address is another one,
// and MARK_VISIT would hide the page someone just opened.
const ONCE = `if(!window.stardHead){window.stardHead=1;${MARK_VISIT}${KEEP_EARLY_NAME}${SHOW_DISPLAY_FONT}}`;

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
      { rel: "icon", type: "image/svg+xml", href: `${import.meta.env.BASE_URL}favicon.svg` },
      { rel: "apple-touch-icon", href: `${import.meta.env.BASE_URL}apple-touch-icon.png` },
    ],
    scripts: [{ children: ONCE }],
  }),
  shellComponent: Document,
  component: RootLayout,
});

const DRAWN = import.meta.env.SSR;
const withoutSlash = (address: string) => address.replace(/(.)\/$/, "$1");

/**
 * The address to draw the navigation for. One page can be served at several addresses (404.html for any
 * wrong one), so the first render repeats what the page was drawn at, and the real address follows at once.
 */
function useAddress(): string {
  const address = useRouterState({ select: (state) => state.location.pathname });
  const drawn = useDrawn();
  // The build asks for each page with a slash at its end, which browsers leave out.
  return drawn && !DRAWN ? (document.documentElement.dataset.drawnAt ?? address) : withoutSlash(address);
}

/** The page inside the layout. Until the router has the address's own page, a file drawn for another one still shows that one's. */
function Screen({ shape = false }: { shape?: boolean }) {
  const unresolved = useRouterState({ select: (state) => state.resolvedLocation === undefined });
  // The first render repeats the file's mark: React takes over a page without checking its attributes, so
  // one that was already gone here would stay on the page for good.
  const arriving = useDrawn() || unresolved;
  return (
    <>
      {shape && arriving && <PageShape />}
      <div className="contents" data-arriving={arriving ? "" : undefined}><Outlet /></div>
    </>
  );
}

function Document({ children }: { children: ReactNode }) {
  const address = useRouterState({ select: (state) => state.location.pathname });
  return (
    <html lang="en" className="dark" data-drawn-at={DRAWN ? withoutSlash(address) : undefined} suppressHydrationWarning>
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
  const layout = useDrawn() ? "drawn" : undefined;

  // A game fills everything beside the rail, and on a phone the whole screen (docs/GAME-UI.md §1), where it has its own way out.
  if (pathname === "/run" || pathname === "/team") {
    return (
      <div data-layout={layout} className="flex h-dvh overflow-hidden bg-[#080b0f] text-foreground">
        <Rail at={at} className="game-rail" />
        <div className="min-w-0 flex-1"><PageText /><Screen /></div>
      </div>
    );
  }

  return (
    <div data-layout={layout} className="flex h-dvh flex-col overflow-hidden bg-background text-foreground md:flex-row">
      <Rail at={at} />
      <Panel at={at} pathname={pathname} />
      <main data-scroll-restoration-id="page" className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-4 pt-[calc(env(safe-area-inset-top,0px)+1rem)] md:p-6">
        <PhonePanel at={at} pathname={pathname} />
        <PageText />
        <Screen shape />
        {at?.job.id === "home" && <PhoneFoot />}
      </main>
      <PhoneTabs at={at} />
    </div>
  );
}
