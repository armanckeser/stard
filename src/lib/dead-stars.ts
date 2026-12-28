import REPLACEMENTS from "@/data/replacements.json";
import { freshnessOf } from "./freshness";
import { readPage, type RestStar } from "./public-stars";

// Which of someone's stars are dead, and what to use now. Reads the oldest stars first,
// because dead repos gather there: the newest 500 of an old account hide most of them.

const MAX_PAGES = 10;

export type Replacement = { name: string; stars: number; description: string | null };
export type StarredRepo = RestStar["repo"];

export type DeadStars = {
  /** How many stars were read. */
  read: number;
  /** True when the account has more stars than were read; the ones read are the oldest. */
  more: boolean;
  archived: StarredRepo[];
  /** Not archived, and no push in two years. Some are finished tools. */
  quiet: StarredRepo[];
};

/** The hand-picked replacements for an archived repo (scripts/alternatives/), or none. */
export function replacementsFor(fullName: string): Replacement[] {
  return (REPLACEMENTS as Record<string, Replacement[]>)[fullName.toLowerCase()] ?? [];
}

/** Repos with a known replacement first, then the most starred. */
function byUsefulness(a: StarredRepo, b: StarredRepo): number {
  return Number(replacementsFor(b.full_name).length > 0) - Number(replacementsFor(a.full_name).length > 0) || b.stargazers_count - a.stargazers_count;
}

export function sortOut(repos: StarredRepo[], more: boolean, now = Date.now()): DeadStars {
  return {
    read: repos.length,
    more,
    archived: repos.filter((repo) => repo.archived).sort(byUsefulness),
    quiet: repos.filter((repo) => !repo.archived && freshnessOf(repo.pushed_at, now) === "dormant").sort(byUsefulness),
  };
}

async function read(login: string): Promise<DeadStars> {
  const first = await readPage(login, 1, "oldest");
  if (first.stars.length === 0) throw new Error(`${login} hasn't starred anything public.`);
  const last = Math.min(first.lastPage, MAX_PAGES);
  const rest = await Promise.all(Array.from({ length: last - 1 }, (_, i) => readPage(login, i + 2, "oldest")));
  const repos = new Map([first, ...rest].flatMap((page) => page.stars).map(({ repo }) => [repo.id, repo]));
  return sortOut([...repos.values()], first.lastPage > MAX_PAGES);
}

const reads = new Map<string, Promise<DeadStars>>();

/** One read per username per visit, shared by the front page and /dead: GitHub allows 60 requests an hour. */
export function readDeadStars(login: string): Promise<DeadStars> {
  const key = login.toLowerCase();
  let kept = reads.get(key);
  if (!kept) {
    kept = read(login);
    reads.set(key, kept);
    kept.catch(() => reads.delete(key));
  }
  return kept;
}
