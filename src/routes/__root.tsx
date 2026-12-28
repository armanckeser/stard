import { createRootRoute, Outlet, Link, useRouterState } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import { Star, Compass, Menu, History, FileText, Swords, Gamepad2, House, Ghost } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { DEMO } from "../lib/demo";
import { APP_MODE } from "../lib/mode";
import { DemoCredit } from "@/components/demo-credit";
import { useSignInEnabled } from "../lib/session";
import { MarkGithubIcon } from "@primer/octicons-react";

// The sidebar's Lists read the stars tables, which the front page and Play do without.
const SidebarLists = lazy(() => import("@/components/sidebar-lists"));

export const Route = createRootRoute({ component: RootLayout });

function RootLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  // Following a link in the phone menu should put the page in front of you.
  useEffect(() => setMenuOpen(false), [pathname]);

  const navigation = (
    <>
      <div className="rounded-lg p-3 space-y-0.5">
        <NavLink to="/hub" icon={<House className="w-4 h-4" />} label="Home" />
        {DEMO && <NavLink to="/dead" icon={<Ghost className="w-4 h-4" />} label="Dead Stars" />}
        {/* The demo opens "/" on the hub, so its stars table lives at /organize. */}
        <NavLink to={DEMO ? "/organize" : "/"} icon={<Star className="w-4 h-4" />} label="All Stars" />
        <NavLink to="/explore" icon={<Compass className="w-4 h-4" />} label="Explore" />
        <NavLink to="/compose" icon={<FileText className="w-4 h-4" />} label="Profile" />
        <NavLink to="/run" icon={<Gamepad2 className="w-4 h-4" />} label="Play" />
        <NavLink to="/battle" icon={<Swords className="w-4 h-4" />} label="Battle" />
        {APP_MODE === "local" && <NavLink to="/backups" icon={<History className="w-4 h-4" />} label="Backups" />}
      </div>
      <Suspense fallback={<div className="flex-1" />}><SidebarLists /></Suspense>
      {DEMO ? <DemoCredit /> : <AboutLine />}
    </>
  );

  // Play and a saved team take the whole screen, as a game does (docs/GAME-UI.md §1); each has its own way out.
  if (pathname === "/run" || pathname === "/team") {
    return (
      <div className="h-dvh overflow-hidden bg-[#080b0f] text-foreground">
        <Outlet />
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <header className="flex shrink-0 items-center gap-1 border-b border-border px-2 pt-[env(safe-area-inset-top,0px)] md:hidden">
          <Button variant="ghost" size="icon-lg" className="size-11" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            <Menu className="size-5" />
          </Button>
          <span className="font-display text-base font-bold tracking-tight">Stard</span>
        </header>
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetContent side="left" className="w-72 gap-2 bg-sidebar p-2 pt-[calc(env(safe-area-inset-top,0px)+2.5rem)] pb-[env(safe-area-inset-bottom,0px)]">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            {navigation}
          </SheetContent>
        </Sheet>
        <nav className="hidden w-64 shrink-0 flex-col gap-2 p-2 bg-sidebar md:flex">
          {navigation}
        </nav>
        <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-4 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function NavLink({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors [&.active]:text-primary [&.active]:bg-accent">
      {icon}{label}
    </Link>
  );
}

// Where the source is, for anyone using it over a network (AGPL section 13), and
// that it isn't GitHub's own app.
function AboutLine() {
  const signInEnabled = useSignInEnabled();
  return (
    <div className="px-3 pb-2 text-xs leading-relaxed text-muted-foreground">
      {signInEnabled && (
        <a href="/auth/logout" className="mb-1 block font-medium text-foreground underline-offset-4 hover:underline">
          Sign out
        </a>
      )}
      <p className="flex items-center gap-1.5">
        Stard v{__APP_VERSION__}
        <a href="https://github.com/armanckeser/stard" target="_blank" rel="noopener"
          aria-label="Source code on GitHub" title="Source code on GitHub"
          className="-m-1 rounded p-1 text-muted-foreground transition-colors hover:text-foreground">
          <MarkGithubIcon size={14} />
        </a>
      </p>
      <p>Not affiliated with GitHub.</p>
    </div>
  );
}
