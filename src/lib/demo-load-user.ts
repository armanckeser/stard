import { repoCollection, listCollection, listItemCollection, repoTagCollection, type Repo } from "./collections";
import type { PublicList } from "../../server/github-lists";
import { toListRows } from "./github-list-rows";
import { readPage, type RestStar } from "./public-stars";

// Unauthenticated requests get 60 an hour per IP, so the demo reads at most the
// 500 most recent stars (5 requests). Lists and the health score both need
// GraphQL, which needs a token: Lists come from the demo's Worker (worker/),
// which holds one, and the health score is left out.
const MAX_PAGES = 5;
/** The most stars the demo shows of anyone: their latest. */
export const MAX_STARS = MAX_PAGES * 100;

export type LoadedUser = {
  stars: number;
  lists: number | "unavailable";
  /** Why some of the stars couldn't be read; null when all of them were. */
  missed: string | null;
};

// Null when the Worker can't be reached, as on a copy of the demo without one:
// the stars still load, just without Lists.
async function fetchLists(username: string): Promise<PublicList[] | null> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}api/lists?user=${encodeURIComponent(username)}`);
    if (!response.ok) return null;
    return ((await response.json()) as { lists: PublicList[] }).lists;
  } catch {
    return null;
  }
}

function toRepo({ starred_at, repo: r }: RestStar, importedAt: string): Repo {
  return {
    id: String(r.id),
    github_id: r.id,
    node_id: r.node_id,
    name: r.name,
    full_name: r.full_name,
    owner: r.owner.login,
    description: r.description,
    url: r.html_url,
    homepage: r.homepage || null,
    language: r.language,
    stars: r.stargazers_count,
    forks: r.forks_count,
    topics: r.topics?.length ? r.topics.join(",") : null,
    starred_at,
    notes: null,
    usefulness_rating: null,
    imported_at: importedAt,
    health_score: null,
    health_data: null,
    health_refreshed_at: null,
    is_archived: r.archived,
    pushed_at: r.pushed_at,
    created_at: r.created_at,
  };
}

/** Puts the first 100 stars on screen as soon as they arrive, then the rest together, then the Lists. */
export async function loadUserStars(username: string, onProgress: (status: string) => void): Promise<LoadedUser> {
  // Started first and awaited last: GitHub takes seconds to answer the Lists query.
  const listsRequest = fetchLists(username);
  const first = await readPage(username, 1);
  if (first.stars.length === 0) throw new Error(`${username} hasn't starred anything public.`);

  const now = new Date().toISOString();
  const repos = first.stars.map((star) => toRepo(star, now));
  // Children first, so nothing points at a repo or list that is already gone.
  for (const collection of [repoTagCollection, listItemCollection, listCollection, repoCollection]) {
    const keys = [...collection.keys()];
    if (keys.length > 0) collection.delete(keys);
  }
  repoCollection.insert(repos);

  let missed: string | null = null;
  const lastPage = Math.min(first.lastPage, MAX_PAGES);
  if (lastPage > 1) {
    onProgress(`Read ${repos.length} stars, reading more...`);
    const pages = await Promise.allSettled(Array.from({ length: lastPage - 1 }, (_, index) => readPage(username, index + 2)));
    const seen = new Set(repos.map((repo) => repo.id));
    const rest: Repo[] = [];
    for (const page of pages) {
      if (page.status === "rejected") {
        missed ??= page.reason instanceof Error ? page.reason.message : "Couldn't read the rest.";
        continue;
      }
      for (const star of page.value.stars) {
        // A repo starred during the read pushes the last row of a page onto the next one too.
        if (seen.has(String(star.repo.id))) continue;
        seen.add(String(star.repo.id));
        rest.push(toRepo(star, now));
      }
    }
    if (rest.length > 0) repoCollection.insert(rest);
    repos.push(...rest);
  }

  onProgress("Reading Lists...");
  const publicLists = await listsRequest;
  if (publicLists === null) return { stars: repos.length, lists: "unavailable", missed };
  const rows = toListRows(publicLists, new Map(repos.map((r) => [r.github_id, r.id])));
  if (rows.lists.length > 0) listCollection.insert(rows.lists);
  if (rows.list_items.length > 0) listItemCollection.insert(rows.list_items);
  return { stars: repos.length, lists: rows.lists.length, missed };
}
