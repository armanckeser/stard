// Reads every repo the catalog names from GitHub and scores each one's health with the
// server's own formula, into scripts/alternatives/facts.json. Any token works: all of
// the data is public. Also writes src/data/replacements.json: what the dead stars page
// offers for each archived repo in catalog.ts and replacements.ts, dead picks left out.
//
//   GITHUB_TOKEN=$(gh auth token) npx tsx scripts/alternatives/refresh.ts

import { writeFileSync } from "node:fs";
import { computeHealthScore, type HealthRepoNode } from "../../server/health.ts";
import { DEAD, LICENSED, PRODUCTS } from "./catalog.ts";
import { REPLACEMENTS } from "./replacements.ts";

export type Facts = {
  name: string;
  description: string | null;
  stars: number;
  archived: boolean;
  pushedAt: string | null;
  license: string | null;
  spdx: string | null;
  health: number;
  signals: Record<string, number>;
  /** GitHub's main language and its color, for the language dot. */
  language?: { name: string; color: string | null } | null;
  /** Commits on the default branch in each of the 12 full months before the read, oldest first. */
  commits?: number[];
};

// The 12 full calendar months before this one, oldest first, as [since, until).
const now = new Date();
const MONTHS = Array.from({ length: 12 }, (_, i) => [new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 12 + i, 1)), new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1))]);
const HISTORY = MONTHS.map(([since, until], i) => `c${i}: history(since: "${since.toISOString()}", until: "${until.toISOString()}") { totalCount }`).join(" ");

const FIELDS = `nameWithOwner description stargazerCount isArchived pushedAt licenseInfo { name spdxId } primaryLanguage { name color }
  openIssues: issues(states: [OPEN]) { totalCount } closedIssues: issues(states: [CLOSED]) { totalCount }
  releases(first: 1, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { createdAt } }
  defaultBranchRef { target { ... on Commit { committedDate ${HISTORY} } } } mentionableUsers(first: 1) { totalCount }`;

type Node = HealthRepoNode & { nameWithOwner: string; description: string | null; licenseInfo: { name: string; spdxId: string } | null; primaryLanguage: { name: string; color: string | null } | null };

async function batch(token: string, repos: string[]): Promise<Record<string, Node | null>> {
  const query = `query { ${repos.map((repo, i) => {
    const [owner, name] = repo.split("/");
    return `r${i}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { id ${FIELDS} }`;
  }).join("\n")} }`;
  const response = await fetch("https://api.github.com/graphql", { method: "POST", headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ query }) });
  const json = (await response.json()) as { data?: Record<string, Node | null>; errors?: { message: string }[] };
  for (const error of json.errors ?? []) console.warn(error.message);
  if (!json.data) throw new Error(`GitHub returned ${response.status}`);
  return Object.fromEntries(repos.map((repo, i) => [repo, json.data![`r${i}`]]));
}

function toFacts(node: Node): Facts {
  const { score, data } = computeHealthScore(node, node.stargazerCount, null);
  const signals = Object.fromEntries(Object.entries(data).filter((entry): entry is [string, number] => typeof entry[1] === "number" && entry[0] !== "mentionable_users"));
  const spdx = node.licenseInfo?.spdxId ?? null;
  const target = node.defaultBranchRef?.target as Record<string, unknown> | null | undefined;
  return {
    name: node.nameWithOwner, description: node.description, stars: node.stargazerCount, archived: Boolean(node.isArchived), pushedAt: node.pushedAt ?? null,
    license: node.licenseInfo?.name ?? null, spdx: spdx === "NOASSERTION" ? null : spdx, health: score, signals,
    language: node.primaryLanguage, commits: MONTHS.map((_, i) => (target?.[`c${i}`] as { totalCount?: number } | undefined)?.totalCount ?? 0),
  };
}

const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN is required.");
const all = [...new Set([...PRODUCTS.flatMap((p) => p.picks.map((pick) => pick.repo)), ...DEAD.flatMap((d) => [d.repo, ...d.picks.map((pick) => pick.repo)]), ...LICENSED.flatMap((l) => [l.repo, ...l.picks.map((pick) => pick.repo)])])];
const facts: Record<string, Facts> = {};
for (let i = 0; i < all.length; i += 10) {
  const found = await batch(token, all.slice(i, i + 10));
  for (const [repo, node] of Object.entries(found)) {
    if (node) facts[repo] = toFacts(node);
    else console.warn(`missing: ${repo}`);
  }
}
writeFileSync("scripts/alternatives/facts.json", JSON.stringify({ fetchedAt: new Date().toISOString(), repos: facts }, null, 1) + "\n");
console.log(`${Object.keys(facts).length} of ${all.length} repos`);

const picksFor = Object.fromEntries([...DEAD.map((dead) => [dead.repo, dead.picks.slice(0, 3).map((pick) => pick.repo)] as const), ...Object.entries(REPLACEMENTS)]);
const unread = [...new Set(Object.values(picksFor).flat())].filter((repo) => !facts[repo]);
const picks: Record<string, Facts> = { ...facts };
for (let i = 0; i < unread.length; i += 10) {
  for (const [repo, node] of Object.entries(await batch(token, unread.slice(i, i + 10)))) if (node) picks[repo] = toFacts(node);
}
const YEAR_MS = 365 * 24 * 3600 * 1000;
const alive = (pick: Facts | undefined): pick is Facts => Boolean(pick && !pick.archived && pick.pushedAt && Date.now() - Date.parse(pick.pushedAt) < YEAR_MS);
const replacements = Object.fromEntries(
  Object.entries(picksFor)
    .map(([dead, repos]) => [dead.toLowerCase(), repos.map((repo) => picks[repo]).filter(alive).map(({ name, stars, description }) => ({ name, stars, description }))] as const)
    .filter(([, live]) => live.length > 0)
    .sort(([a], [b]) => a.localeCompare(b)),
);
writeFileSync("src/data/replacements.json", JSON.stringify(replacements, null, 1) + "\n");
console.log(`${Object.keys(replacements).length} of ${Object.keys(picksFor).length} archived repos have a live replacement`);
