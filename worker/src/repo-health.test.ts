import { afterEach, expect, test, vi } from "vitest";
import type { FactsNode } from "../../server/repo-health.ts";
import { readHealth } from "./repo-health.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const SOURCE: FactsNode = {
  nameWithOwner: "greendale/blanket-fort-sim", description: "Simulate blanket forts in clay", stargazerCount: 200, forkCount: 1, isArchived: false,
  createdAt: null, pushedAt: null, mentionableUsers: { totalCount: 1 }, defaultBranchRef: null, primaryLanguage: { name: "JavaScript", color: null },
  owner: { avatarUrl: "" }, openIssues: { totalCount: 0 }, closedIssues: { totalCount: 0 }, releases: { totalCount: 0 },
  // GitHub gives topics in alphabetical order, so the first says least about the repo.
  repositoryTopics: { nodes: ["agent-skills", "blanket", "clay"].map((name) => ({ topic: { name } })) },
};

const found = (nameWithOwner: string, stargazerCount: number, description: string, topics: string[]) => ({
  nameWithOwner, url: `https://github.com/${nameWithOwner}`, description, stargazerCount, pushedAt: "2026-11-01T00:00:00Z", isArchived: false, isFork: false,
  primaryLanguage: { name: "JavaScript" }, repositoryTopics: { nodes: topics.map((name) => ({ topic: { name } })) },
});

async function relatedTo(node: FactsNode, answer: unknown[]): Promise<{ related: string[]; query: string }> {
  let query = "";
  vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
    if (!init?.body) return Response.json([]);
    query += (JSON.parse(String(init.body)) as { query: string }).query;
    return Response.json({ data: { h: null, b0: { nodes: answer } } });
  });
  const health = await readHealth("token", node, Date.parse("2026-11-22T12:00:00Z"));
  return { related: health.related.map((repo) => repo.name), query };
}

test("repos like it share what the repo does, not its alphabetically first topic", async () => {
  const { related, query } = await relatedTo(SOURCE, [
    found("city-college/every-skill", 90_000, "Agent skills for everything", ["agent-skills"]),
    found("troy-barnes/pillow-fort", 300, "Build a blanket fort from clay", ["blanket", "clay"]),
  ]);
  expect(query).not.toContain("topic:agent-skills");
  expect(related).toEqual(["troy-barnes/pillow-fort"]);
});

test("a repo with nothing close gets no list", async () => {
  const { related } = await relatedTo(SOURCE, [found("city-college/mascot", 90_000, "The official mascot", ["sports"])]);
  expect(related).toEqual([]);
});
