import type { FactsNode, RepoHealth } from "../../server/repo-health.ts";
import { buildQueries, rankSimilar, type QueryResult, type SimilarSource } from "../../server/similar.ts";
import { askGitHub } from "./github-budget.ts";

// Reads a repo's health as its /repo page shows it: stars gained per week, a year of commits,
// merged pull requests, new issues and releases, its license, and repos like it
// (server/similar.ts picks them). Three reads from GitHub (one REST, two GraphQL queries of a point each), kept in D1
// for a day so a page, and the list of top repos, can draw it within the Worker's
// subrequest budget. server/repo-health.ts draws it.

export type KeptHealth = { name: string; health: RepoHealth; readAt: number };

/** Where health is kept: D1's repo_health table, or nothing (every page reads GitHub). */
export type HealthStore = {
  read: (names: string[]) => Promise<KeptHealth[]>;
  keep: (name: string, health: RepoHealth, readAt: number) => Promise<void>;
};

export const HEALTH_KEPT_FOR = 24 * 3600 * 1000;

const HEADERS = (token: string) => ({ Authorization: `bearer ${token}`, "User-Agent": "stars-demo-lists", Accept: "application/vnd.github+json" });

type Week = { week: number; total: number };

/** The last 12 calendar months, the current one last, as [YYYY-MM, start, end). */
function monthsTo(now: number): [string, string, string][] {
  const today = new Date(now);
  return Array.from({ length: 12 }, (_, i) => {
    const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11 + i, 1));
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    return [start.toISOString().slice(0, 7), start.toISOString().slice(0, 10), end.toISOString().slice(0, 10)];
  });
}

type ActivityData = {
  h: {
    licenseInfo: { spdxId: string | null; name: string } | null;
    releases: { nodes: { createdAt: string }[] };
    defaultBranchRef: { target: Record<string, { totalCount: number } | string | undefined> | null } | null;
  } | null;
} & Record<string, { issueCount: number } | unknown>;

type FoundRepo = {
  nameWithOwner: string;
  url: string;
  description: string | null;
  stargazerCount: number;
  pushedAt: string | null;
  isArchived: boolean;
  isFork: boolean;
  primaryLanguage: { name: string } | null;
  repositoryTopics: { nodes: { topic: { name: string } }[] };
};

const FOUND_FIELDS = "nameWithOwner url description stargazerCount pushedAt isArchived isFork primaryLanguage { name } repositoryTopics(first: 20) { nodes { topic { name } } }";
/** Candidates read per search. Ranking them runs on the Worker's 10 ms of CPU, so the list stays short. */
const FOUND_PER_SEARCH = 12;
const MAX_RELATED = 6;
/** Below this a repo shares a stray word and little else; the page shows no list before a wrong one. */
const MIN_RELATED_SCORE = 3;

const searchItems = (found: unknown): QueryResult["items"] =>
  ((found as { nodes?: (Partial<FoundRepo> | null)[] } | undefined)?.nodes ?? []).flatMap((node) => {
    if (!node?.nameWithOwner) return [];
    return [{
      full_name: node.nameWithOwner,
      html_url: node.url ?? `https://github.com/${node.nameWithOwner}`,
      description: node.description ?? null,
      language: node.primaryLanguage?.name ?? null,
      topics: node.repositoryTopics?.nodes.map((entry) => entry.topic.name) ?? [],
      stargazers_count: node.stargazerCount ?? 0,
      pushed_at: node.pushedAt ?? null,
      archived: node.isArchived ?? false,
      fork: node.isFork ?? false,
    }];
  });

/** Reads `node`'s health from GitHub: three requests. */
export async function readHealth(token: string, node: FactsNode, now: number): Promise<RepoHealth> {
  const full = node.nameWithOwner;
  const [owner, name] = full.split("/");
  const months = monthsTo(now);
  const source: SimilarSource = {
    full_name: full, description: node.description, language: node.primaryLanguage?.name ?? null,
    topics: node.repositoryTopics.nodes.map((entry) => entry.topic.name).join(","), stars: node.stargazerCount,
  };
  const asks = buildQueries(source);
  const history = months.map(([, from, to], i) => `c${i}: history(since: "${from}T00:00:00Z", until: "${to}T00:00:00Z") { totalCount }`).join(" ");
  const searches = months
    .map(([, from, to], i) => {
      const range = `${from}..${to}`;
      return ` p${i}: search(query: ${JSON.stringify(`repo:${full} is:pr is:merged merged:${range}`)}, type: ISSUE, first: 0) { issueCount } i${i}: search(query: ${JSON.stringify(`repo:${full} is:issue created:${range}`)}, type: ISSUE, first: 0) { issueCount }`;
    })
    .join("");
  // A request of its own: GitHub runs the searches of one query in turn, and a visitor waits for them.
  const related = asks
    .map(({ q, sort }, i) => ` b${i}: search(query: ${JSON.stringify(sort === "stars" ? `${q} sort:stars-desc` : q)}, type: REPOSITORY, first: ${FOUND_PER_SEARCH}) { nodes { ... on Repository { ${FOUND_FIELDS} } } }`)
    .join("");
  const query = `query { h: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { licenseInfo { spdxId name } releases(first: 100, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { createdAt } } defaultBranchRef { target { ... on Commit { committedDate ${history} } } } }${searches} }`;

  const [weeksReply, activityReply, relatedReply] = await Promise.all([
    fetch(`https://api.github.com/repos/${full}/stargazers/history`, { headers: HEADERS(token) }),
    askGitHub(token, { query }),
    askGitHub(token, { query: `query {${related} }` }),
  ]);
  const weeks = weeksReply.ok ? ((await weeksReply.json()) as Week[]).filter((week) => typeof week.total === "number").sort((a, b) => a.week - b.week) : [];
  const json = (await activityReply.json().catch(() => ({}))) as { data?: ActivityData };
  if (!json.data) throw new Error(`GitHub returned ${activityReply.status}`);
  const data = json.data;
  const found = ((await relatedReply.json().catch(() => ({}))) as { data?: Record<string, unknown> }).data;
  // Thrown, not drawn without its list: the page would be kept that way for a day.
  if (!found) throw new Error(`GitHub returned ${relatedReply.status} for similar repos`);
  const target = data.h?.defaultBranchRef?.target ?? {};
  const countOf = (value: unknown) => (value as { totalCount?: number; issueCount?: number } | undefined)?.totalCount ?? (value as { issueCount?: number } | undefined)?.issueCount ?? 0;
  const releaseDates = data.h?.releases.nodes.map((release) => release.createdAt) ?? [];
  const license = data.h?.licenseInfo;
  return {
    weeks: weeks.map((week) => week.total),
    weekStart: weeks[0]?.week ?? 0,
    months: months.map(([month]) => month),
    commits: months.map((_, i) => countOf(target[`c${i}`])),
    merged: months.map((_, i) => countOf(data[`p${i}`])),
    issues: months.map((_, i) => countOf(data[`i${i}`])),
    releases: months.map(([month]) => releaseDates.filter((date) => date.startsWith(month)).length),
    license: license ? { id: license.spdxId ?? "OTHER", name: license.name } : null,
    lastCommit: typeof target.committedDate === "string" ? target.committedDate : node.pushedAt,
    latestRelease: releaseDates[0] ?? null,
    related: rankSimilar(source, asks.map(({ kind }, i) => ({ kind, items: searchItems(found[`b${i}`]) })), now)
      .filter((repo) => repo.score >= MIN_RELATED_SCORE)
      .slice(0, MAX_RELATED)
      .map((repo) => ({ name: repo.full_name, stars: repo.stars, description: repo.description })),
  };
}

/** `node`'s health: kept in `store` under a day old, or read from GitHub and kept. */
export async function healthFor(token: string, node: FactsNode, now: number, store?: HealthStore): Promise<RepoHealth> {
  const [kept] = store ? await store.read([node.nameWithOwner]).catch((error) => (console.error(error), [] as KeptHealth[])) : [];
  if (kept && now - kept.readAt < HEALTH_KEPT_FOR) return kept.health;
  const health = await readHealth(token, node, now);
  if (store) await store.keep(node.nameWithOwner, health, now).catch((error) => console.error(error));
  return health;
}
