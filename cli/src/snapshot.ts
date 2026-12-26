import { readStars, type GitHubClient, type StarredEdge } from "../../server/github.ts";
import { fetchViewerLists, type GitHubList } from "../../server/github-lists.ts";
import type { GitHubSnapshot } from "../../src/lib/backup.ts";

export type GitHubRead = { stars: StarredEdge[]; lists: GitHubList[]; readAt: number };

/** Every star and every List, read fresh, all pages. */
export async function readGitHub(github: GitHubClient): Promise<GitHubRead> {
  const readAt = Date.now();
  const [stars, lists] = await Promise.all([readStars(github), fetchViewerLists(github.graphql)]);
  return { stars, lists, readAt };
}

/** What a backup records of a read. */
export function snapshotOf({ stars, lists }: GitHubRead): GitHubSnapshot {
  return {
    stars: stars.map(({ node, starredAt }) => ({ githubId: node.databaseId, nodeId: node.id, fullName: node.nameWithOwner, starredAt })),
    lists,
  };
}

export async function readGitHubSnapshot(github: GitHubClient): Promise<GitHubSnapshot> {
  return snapshotOf(await readGitHub(github));
}
