// Reads every repo the catalog names from GitHub and scores each one's health with the
// server's own formula, into scripts/alternatives/facts.json. Any token works: all of
// the data is public.
//
//   GITHUB_TOKEN=$(gh auth token) npx tsx scripts/alternatives/refresh.ts

import { writeFileSync } from "node:fs";
import { computeHealthScore, type HealthRepoNode } from "../../server/health.ts";
import { DEAD, LICENSED, PRODUCTS } from "./catalog.ts";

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
};

const FIELDS = `nameWithOwner description stargazerCount isArchived pushedAt licenseInfo { name spdxId }
  openIssues: issues(states: [OPEN]) { totalCount } closedIssues: issues(states: [CLOSED]) { totalCount }
  releases(first: 1, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { createdAt } }
  defaultBranchRef { target { ... on Commit { committedDate } } } mentionableUsers(first: 1) { totalCount }`;

type Node = HealthRepoNode & { nameWithOwner: string; description: string | null; licenseInfo: { name: string; spdxId: string } | null };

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
  return {
    name: node.nameWithOwner, description: node.description, stars: node.stargazerCount, archived: Boolean(node.isArchived), pushedAt: node.pushedAt ?? null,
    license: node.licenseInfo?.name ?? null, spdx: spdx === "NOASSERTION" ? null : spdx, health: score, signals,
  };
}

const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN is required.");
const all = [...new Set([...PRODUCTS.flatMap((p) => p.picks.map((pick) => pick.repo)), ...DEAD.flatMap((d) => [d.repo, ...d.picks.map((pick) => pick.repo)]), ...LICENSED.flatMap((l) => [l.repo, ...l.picks.map((pick) => pick.repo)])])];
const facts: Record<string, Facts> = {};
for (let i = 0; i < all.length; i += 20) {
  const found = await batch(token, all.slice(i, i + 20));
  for (const [repo, node] of Object.entries(found)) {
    if (node) facts[repo] = toFacts(node);
    else console.warn(`missing: ${repo}`);
  }
}
writeFileSync("scripts/alternatives/facts.json", JSON.stringify({ fetchedAt: new Date().toISOString(), repos: facts }, null, 1) + "\n");
console.log(`${Object.keys(facts).length} of ${all.length} repos`);
