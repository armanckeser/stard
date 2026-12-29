import { Link } from "@tanstack/react-router";
import { lazy, Suspense, useState, type ComponentType, type ReactNode } from "react";
import { MarkGithubIcon } from "@primer/octicons-react";
import { ChartNoAxesColumn, Compass, Ellipsis, FileText, Gamepad2, House, Star } from "lucide-react";
import { AboutStard } from "@/components/about-stard";
import { PANEL_LINK } from "@/components/panel-link";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { DEMO } from "@/lib/demo";
import { APP_MODE } from "@/lib/mode";
import { jobsFor, type Job, type Page } from "@/lib/navigation";
import { CARD_ORIGIN, REPO_URL } from "@/lib/published-list";
import { savedLogin } from "@/lib/visitor";

// The navigation, laid out as Slack's: a rail of the things people come to do, then a panel
// of what is inside the current one. On a phone the rail runs along the bottom and the panel
// becomes a row at the top of the page. What goes where is in src/lib/navigation.ts.

// Both read the stars tables, which Home and Play do without.
const SidebarLists = lazy(() => import("@/components/sidebar-lists"));
const StarThisRepo = lazy(() => import("@/components/star-this-repo"));

const JOBS = jobsFor(APP_MODE);
const ICONS: Record<Job["id"], ComponentType<{ className?: string }>> = {
  home: House, stars: Star, insights: ChartNoAxesColumn, play: Gamepad2, readme: FileText, discover: Compass,
};

const RAIL_ITEM =
  "flex w-full flex-col items-center gap-1 rounded-lg py-2 text-center text-[11px] leading-tight font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring [&.active]:bg-accent [&.active]:text-primary";

function PageLink({ page, active, className, children }: { page: Page; active: boolean; className: string; children: ReactNode }) {
  const shared = { className: `${className} ${active ? "active" : ""}`, "aria-current": active ? ("page" as const) : undefined };
  if (!page.onSite) return <Link to={page.path} activeProps={{}} {...shared}>{children}</Link>;
  // Wrapped is about one person: the visitor, once they have typed a name.
  const login = page.path === "/wrapped" ? savedLogin() : undefined;
  return <a href={`${CARD_ORIGIN}${page.path}${login ? `/${login}` : ""}`} {...(DEMO ? {} : { target: "_blank", rel: "noopener" })} {...shared}>{children}</a>;
}

function JobLink({ job, active, className }: { job: Job; active: boolean; className: string }) {
  const Icon = ICONS[job.id];
  return <PageLink page={job.pages[0]} active={active} className={className}><Icon className="size-5" />{job.label}</PageLink>;
}

/** The demo has no token and shows other people's stars, so there the star is a link that always stays. */
function StarStard({ className }: { className: string }) {
  const label = <><MarkGithubIcon size={20} /> Star Stard</>;
  if (DEMO) return <a href={REPO_URL} target="_blank" rel="noopener" className={className}>{label}</a>;
  return <Suspense fallback={null}><StarThisRepo className={className}>{label}</StarThisRepo></Suspense>;
}

export type Place = { job: Job; page: Page } | undefined;

export function Rail({ at, className = "" }: { at: Place; className?: string }) {
  const [last, ...rest] = [...JOBS].reverse();
  return (
    <nav aria-label="Stard" className={`hidden w-19 shrink-0 flex-col items-center gap-1 overflow-y-auto bg-sidebar px-1.5 py-3 md:flex ${className}`}>
      {rest.reverse().map((job) => <JobLink key={job.id} job={job} active={at?.job.id === job.id} className={RAIL_ITEM} />)}
      <div className="flex-1" />
      <JobLink job={last} active={at?.job.id === last.id} className={RAIL_ITEM} />
      <StarStard className={RAIL_ITEM} />
      <Popover>
        <PopoverTrigger className={RAIL_ITEM}><Ellipsis className="size-5" />About</PopoverTrigger>
        <PopoverContent side="right" align="end"><AboutStard /></PopoverContent>
      </Popover>
    </nav>
  );
}

const pagesOf = (at: Place) => (at && JOBS.find((job) => job.id === at.job.id)?.pages) || [];
// Play has none: its games start from one screen, and a second column would come and go around them.
const hasPanel = (at: Place) => at?.job.id === "stars" || (at?.job.id !== "play" && pagesOf(at).length > 1);
// "/list/…" belongs to All stars, but there the List's own row is the one you are on.
const isOn = (page: Page, at: Place, pathname: string) => page.path === at?.page.path && !pathname.startsWith("/list/");

export function Panel({ at, pathname }: { at: Place; pathname: string }) {
  if (!at || !hasPanel(at)) return null;
  return (
    <nav aria-label={at.job.label} className="hidden w-54 shrink-0 flex-col gap-5 overflow-y-auto overscroll-contain border-x bg-sidebar px-2 py-4 md:flex">
      <div className="space-y-0.5">
        <h2 className="mb-2 px-3 font-display text-lg font-bold tracking-tight">{at.job.label}</h2>
        {pagesOf(at).map((page) => <PageLink key={page.path} page={page} active={isOn(page, at, pathname)} className={PANEL_LINK}>{page.label}</PageLink>)}
      </div>
      {at.job.id === "stars" && <Suspense fallback={null}><SidebarLists /></Suspense>}
    </nav>
  );
}

const CHIP =
  "flex h-11 shrink-0 items-center rounded-lg border px-3.5 text-sm font-medium whitespace-nowrap text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring [&.active]:border-transparent [&.active]:bg-accent [&.active]:text-primary";

/** The panel on a phone. The Lists open in a sheet, because there can be 32 of them. */
export function PhonePanel({ at, pathname }: { at: Place; pathname: string }) {
  const [listsOpenOn, setListsOpenOn] = useState<string | null>(null);
  if (!at || !hasPanel(at)) return null;
  return (
    <nav aria-label={at.job.label} className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:hidden">
      {pagesOf(at).map((page) => <PageLink key={page.path} page={page} active={isOn(page, at, pathname)} className={CHIP}>{page.label}</PageLink>)}
      {at.job.id === "stars" && (
        <>
          <button type="button" className={`${CHIP} ${pathname.startsWith("/list/") ? "active" : ""}`} onClick={() => setListsOpenOn(pathname)}>Lists</button>
          {/* Open only on the page it was opened from, so choosing a List puts that List in front of you. */}
          <Sheet open={listsOpenOn === pathname} onOpenChange={(open) => setListsOpenOn(open ? pathname : null)}>
            <SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto overscroll-contain rounded-t-2xl p-4 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
              <SheetTitle className="sr-only">Your Lists</SheetTitle>
              <Suspense fallback={null}><SidebarLists /></Suspense>
            </SheetContent>
          </Sheet>
        </>
      )}
    </nav>
  );
}

// Five fit a thumb's reach; Discover is at the foot of Home on a phone.
export function PhoneTabs({ at }: { at: Place }) {
  return (
    <nav aria-label="Stard" className="flex shrink-0 border-t bg-sidebar px-1 pt-1 pb-[calc(env(safe-area-inset-bottom,0px)+0.25rem)] md:hidden">
      {JOBS.filter((job) => job.id !== "discover").map((job) => <JobLink key={job.id} job={job} active={at?.job.id === job.id} className={`${RAIL_ITEM} [&.active]:bg-transparent`} />)}
    </nav>
  );
}

/** What the rail holds below the jobs, at the foot of Home on a phone. */
export function PhoneFoot() {
  const discover = JOBS.find((job) => job.id === "discover")!;
  return (
    <footer className="mt-10 space-y-5 border-t pt-5 md:hidden">
      <section>
        <h2 className="px-3 pb-1 font-display text-lg font-bold">{discover.label}</h2>
        {discover.pages.map((page) => <PageLink key={page.path} page={page} active={false} className={PANEL_LINK}>{page.label}</PageLink>)}
      </section>
      <StarStard className={PANEL_LINK} />
      <div className="px-3"><AboutStard /></div>
    </footer>
  );
}
