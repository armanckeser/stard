import { WRAPPED_YEAR } from "../../server/wrapped.ts";

// Every page someone can go to, grouped by what they came to do. The app's navigation
// (src/components/navigation.tsx), the content pages' (site/src/layouts/BaseLayout.astro) and the
// Wrapped page's (worker/src/wrapped.ts) are all drawn from this list, so a page added here shows in each.

type Build = "server" | "demo" | "local";
export type Page = {
  label: string;
  path: string;
  /** Served by the public site or its Worker, so the app leaves its router to open it. */
  onSite?: true;
  /** The builds that have the page, when not all do. */
  only?: Build;
  /** Other addresses that belong to the page. */
  also?: string[];
};

export const JOBS = [
  { id: "home", label: "Home", pages: [{ label: "Home", path: "/hub" }] },
  {
    id: "stars",
    label: "Stars",
    pages: [
      { label: "All stars", path: "/organize", also: ["/", "/list"] },
      { label: "Dead repos", path: "/dead", only: "demo" },
      { label: "Backups", path: "/backups", only: "local" },
    ],
  },
  {
    id: "insights",
    label: "Insights",
    pages: [
      { label: "Early finds", path: "/finds" },
      { label: `${WRAPPED_YEAR} Wrapped`, path: "/wrapped", onSite: true },
      { label: "Your taste", path: "/explore" },
    ],
  },
  {
    id: "play",
    label: "Play",
    // Play opens on a page of its own: a run takes the whole screen, navigation included.
    pages: [
      { label: "Your team", path: "/play" },
      { label: "Play a run", path: "/run", also: ["/team"] },
      { label: "Battle a friend", path: "/battle", also: ["/game"] },
    ],
  },
  { id: "readme", label: "README", pages: [{ label: "README cards", path: "/compose" }] },
  {
    id: "discover",
    label: "Discover",
    pages: [
      { label: "Alternatives", path: "/alternatives/", onSite: true },
      { label: "Most-starred repos", path: "/repo", onSite: true },
      { label: "Guides", path: "/guides/", onSite: true },
      { label: "Blog", path: "/blog/", onSite: true },
    ],
  },
] as const satisfies { id: string; label: string; pages: Page[] }[];

export type Job = { id: (typeof JOBS)[number]["id"]; label: string; pages: Page[] };

/** The jobs with the pages one build has. */
export const jobsFor = (build: Build): Job[] =>
  JOBS.map((job) => ({ ...job, pages: (job.pages as readonly Page[]).filter((page) => !page.only || page.only === build) }));

const holds = (address: string, pathname: string) => {
  const base = address.replace(/\/$/, "");
  return pathname === address || pathname === base || (base !== "" && pathname.startsWith(`${base}/`));
};

/** The job and page an address belongs to, or nothing for an address that is in no job. */
export function whereIs(pathname: string): { job: Job; page: Page } | undefined {
  for (const job of JOBS as readonly Job[]) {
    const page = job.pages.find(({ path, also = [] }) => [path, ...also].some((address) => holds(address, pathname)));
    if (page) return { job, page };
  }
  return undefined;
}
