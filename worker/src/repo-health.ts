import type { FactsNode, RepoHealth } from "../../server/repo-health.ts";
import { askGitHub } from "./github-budget.ts";

// Reads a repo's health as its /repo page shows it: stars gained per week, a year of commits,
// merged pull requests, new issues and releases, its license, and repos on the same
// topic. Two reads from GitHub (one REST, one GraphQL query of one point), kept in D1
// for a day so a page, and the list of top repos, can draw it within the Worker's
// subrequest budget. server/repo-health.ts draws it.

export type KeptHealth = { name: string; health: RepoHealth; readAt: number };

/** Where health is kept: D1's repo_health table, or nothing (every page reads GitHub). */
export type HealthStore = {
  read: (names: string[]) => Promise<KeptHealth[]>;
  keep: (name: string, health: RepoHealth, readAt: number) => Promise<void>;
};

export const HEALTH_KEPT_FOR = 24 * 3600 * 1000;

export function d1HealthStore(db: D1Database): HealthStore {
  return {
    read: async (names) => {
      if (names.length === 0) return [];
      const { results } = await db
        .prepare(`SELECT name, health, read_at FROM repo_health WHERE name IN (${names.map(() => "?").join(", ")})`)
        .bind(...names.map((name) => name.toLowerCase()))
        .all<{ name: string; health: string; read_at: number }>();
      return results.map((row) => ({ name: row.name, health: JSON.parse(row.health) as RepoHealth, readAt: row.read_at }));
    },
    keep: async (name, health, readAt) => {
      await db
        .prepare("INSERT INTO repo_health (name, health, read_at) VALUES (?, ?, ?) ON CONFLICT (name) DO UPDATE SET health = excluded.health, read_at = excluded.read_at")
        .bind(name.toLowerCase(), JSON.stringify(health), readAt)
        .run();
    },
  };
}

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
  b0?: { nodes: ({ nameWithOwner?: string; stargazerCount?: number; description?: string | null } | null)[] };
} & Record<string, { issueCount: number } | unknown>;

/** Reads `node`'s health from GitHub: two requests. */
export async function readHealth(token: string, node: FactsNode, now: number): Promise<RepoHealth> {
  const full = node.nameWithOwner;
  const [owner, name] = full.split("/");
  const months = monthsTo(now);
  const topic = node.repositoryTopics.nodes[0]?.topic.name;
  const near = topic ? `topic:${topic}` : node.primaryLanguage ? `language:${JSON.stringify(node.primaryLanguage.name)}` : null;
  const history = months.map(([, from, to], i) => `c${i}: history(since: "${from}T00:00:00Z", until: "${to}T00:00:00Z") { totalCount }`).join(" ");
  const searches = months
    .map(([, from, to], i) => {
      const range = `${from}..${to}`;
      return ` p${i}: search(query: ${JSON.stringify(`repo:${full} is:pr is:merged merged:${range}`)}, type: ISSUE, first: 0) { issueCount } i${i}: search(query: ${JSON.stringify(`repo:${full} is:issue created:${range}`)}, type: ISSUE, first: 0) { issueCount }`;
    })
    .join("");
  const related = near ? ` b0: search(query: ${JSON.stringify(`${near} stars:>=100 sort:stars-desc`)}, type: REPOSITORY, first: 7) { nodes { ... on Repository { nameWithOwner stargazerCount description } } }` : "";
  const query = `query { h: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { licenseInfo { spdxId name } releases(first: 100, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { createdAt } } defaultBranchRef { target { ... on Commit { committedDate ${history} } } } }${searches}${related} }`;

  const [weeksReply, activityReply] = await Promise.all([
    fetch(`https://api.github.com/repos/${full}/stargazers/history`, { headers: HEADERS(token) }),
    askGitHub(token, { query }),
  ]);
  const weeks = weeksReply.ok ? ((await weeksReply.json()) as Week[]).filter((week) => typeof week.total === "number").sort((a, b) => a.week - b.week) : [];
  const json = (await activityReply.json().catch(() => ({}))) as { data?: ActivityData };
  if (!json.data) throw new Error(`GitHub returned ${activityReply.status}`);
  const data = json.data;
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
    related: (data.b0?.nodes ?? [])
      .flatMap((repo) => (repo?.nameWithOwner && repo.nameWithOwner.toLowerCase() !== full.toLowerCase() ? [{ name: repo.nameWithOwner, stars: repo.stargazerCount ?? 0, description: repo.description ?? null }] : []))
      .slice(0, 6),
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
