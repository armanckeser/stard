import { createRootRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { Panel, PhoneFoot, PhonePanel, PhoneTabs, Rail } from "@/components/navigation";
import { whereIs } from "../lib/navigation";

export const Route = createRootRoute({ component: RootLayout });

function RootLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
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
