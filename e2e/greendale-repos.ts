import type { FactsNode, RepoHealth } from "../server/repo-health.ts";
import type { RepoPagesData } from "../server/repo-view.ts";

// Invented repos for the tests of the repo pages: three the build draws ahead of time, and one it has no page for.

type Repo = { node: FactsNode; health: RepoHealth };

export const NOW = Date.parse("2026-12-15T12:00:00Z");
const MONTHS = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`);

function repo(nameWithOwner: string, stars: number): Repo {
  return {
    node: {
      nameWithOwner, description: `${nameWithOwner.split("/")[1]}, kept by the study group`, stargazerCount: stars, forkCount: 101, isArchived: false,
      createdAt: "2019-09-17T00:00:00Z", pushedAt: "2026-12-14T00:00:00Z", mentionableUsers: { totalCount: 7 }, defaultBranchRef: { target: { history: { totalCount: 1100 } } },
      primaryLanguage: { name: "TypeScript", color: "#3178c6" }, owner: { avatarUrl: "" }, openIssues: { totalCount: 6 }, closedIssues: { totalCount: 97 }, releases: { totalCount: 12 },
      repositoryTopics: { nodes: [{ topic: { name: "community" } }] },
    },
    health: {
      weeks: Array.from({ length: 30 }, (_, i) => i + 1), weekStart: Date.parse("2026-05-17T00:00:00Z") / 1000, months: MONTHS,
      commits: MONTHS.map((_, i) => 10 + i), merged: MONTHS.map(() => 4), issues: MONTHS.map(() => 3), releases: MONTHS.map(() => 1),
      license: { id: "MIT", name: "MIT License" }, lastCommit: "2026-12-14T00:00:00Z", latestRelease: "2026-12-01T00:00:00Z",
      related: [{ name: "greendale/study-room.js", stars: 90_000, description: "Room F, by the hour" }],
    },
  };
}

const built = [repo("greendale/paintball", 100_000), repo("greendale/study-room.js", 90_000), repo("greendale/enrollment.json", 80_000)];
export const UNBUILT = repo("greendale/air-conditioning-annex", 1_100);
export const REPOS: RepoPagesData = { builtAt: NOW, top: built.map(({ node }) => ({ name: node.nameWithOwner, stars: node.stargazerCount })), repos: built };
