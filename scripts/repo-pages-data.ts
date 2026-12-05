// The data for the /repo pages the site builds ahead of time (site/src/pages/repo/): the facts and
// health the Worker keeps in D1 for the most-starred repos, read once per Pages build. Repos
// outside the file, or read from GitHub over a week ago, are drawn by the Worker on request.
//
//   GITHUB_TOKEN=... CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... npx tsx scripts/repo-pages-data.ts
//
// The ranks ("number 3 of the most-starred repos") come from the GitHub search the Worker's list uses.
//
// Writes site/src/data/repos.json; without D1 access it writes no repos, and the Worker draws them all.

import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { FACTS_KEPT_FOR, type FactsNode } from "../worker/src/battle.ts";
import type { RepoHealth } from "../worker/src/repo-health.ts";
import { readTopRepos, type TopRepo } from "../worker/src/repo-page.ts";

/** How many repo pages the site builds. */
const BUILT = 1000;

export type RepoPagesData = { builtAt: number; top: TopRepo[]; repos: { node: FactsNode; health: RepoHealth }[] };

function d1<T>(sql: string): T[] {
  // Wrangler from worker/ (npm ci --prefix worker), run without a shell so the SQL arrives whole.
  const out = execFileSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "d1", "execute", "stard", "--remote", "--json", "--command", sql], { cwd: "worker", encoding: "utf8", maxBuffer: 512 * 1024 * 1024 });
  return (JSON.parse(out) as { results: T[] }[])[0].results;
}

async function read(now: number): Promise<RepoPagesData> {
  const top = await readTopRepos(process.env.GITHUB_TOKEN ?? "");
  const rows = d1<{ facts: string; health: string }>(
    `SELECT f.facts AS facts, h.health AS health FROM repo_facts f JOIN repo_health h ON h.name = f.name WHERE f.read_at > ${now - FACTS_KEPT_FOR} AND h.read_at > ${now - FACTS_KEPT_FOR} ORDER BY CAST(json_extract(f.facts, '$.stargazerCount') AS INTEGER) DESC LIMIT ${BUILT}`,
  );
  return { builtAt: now, top, repos: rows.map((row) => ({ node: JSON.parse(row.facts) as FactsNode, health: JSON.parse(row.health) as RepoHealth })) };
}

const now = Date.now();
let data: RepoPagesData = { builtAt: now, top: [], repos: [] };
try {
  data = await read(now);
} catch (error) {
  console.error(`No D1 or GitHub access, so the Worker draws every repo page: ${error instanceof Error ? error.message.split("\n")[0] : error}`);
}
mkdirSync("site/src/data", { recursive: true });
writeFileSync("site/src/data/repos.json", JSON.stringify(data));
console.log(`${data.repos.length} repo pages to build, ${data.top.length} in the most-starred list.`);
