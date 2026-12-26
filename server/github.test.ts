import { afterEach, describe, expect, test } from "vitest";
import { changeRepoList, createGitHubClient, GitHubError, readStars, starredPages, type GitHubClient, type StarredEdge } from "./github.ts";
import { startFakeGitHub, type FakeGitHub } from "../scripts/fake-github.ts";

let fake: FakeGitHub;

// Repo 140 sits past the first page of Paintball's 150 items: the case a local
// copy cut at 100 items gets wrong.
const DEEP_REPO = { repoNodeId: "R_1140", repoGithubId: 1140 };

async function start(): Promise<GitHubClient> {
  fake = await startFakeGitHub({
    repoCount: 160,
    lists: [
      { name: "Paintball", repoIndexes: Array.from({ length: 150 }, (_, index) => index) },
      { name: "Darkest Timeline", isPrivate: true, repoIndexes: [140] },
      { name: "Troy and Abed in the Morning", repoIndexes: [1] },
      { name: "Pillow Fort", repoIndexes: [] },
    ],
  });
  return createGitHubClient("fake-token", fake.url);
}

function listsHolding(nodeId: string): string[] {
  return fake.lists.filter((list) => list.itemIds.includes(nodeId)).map((list) => list.name).sort();
}

afterEach(async () => {
  // A test that takes GitHub offline has closed it already.
  await fake.close().catch(() => {});
});

describe("changeRepoList", () => {
  test("changeRepoList_keeps_the_repos_other_lists_when_adding_it_to_one_more", async () => {
    // Regression guarded: the full set sent to updateUserListsForItem was built from
    // Postgres or the browser, which can lack List items past the first 100, so adding
    // a repo to a List silently removed it from its other GitHub Lists.
    const github = await start();

    const listIds = await changeRepoList(github, { ...DEEP_REPO, githubListId: fake.listNamed("Troy and Abed in the Morning").id, change: "add" });

    expect(listsHolding("R_1140")).toEqual(["Darkest Timeline", "Paintball", "Troy and Abed in the Morning"]);
    expect(listIds.sort()).toEqual(["UL_1", "UL_2", "UL_3"]);
  });

  test("changeRepoList_removes_only_that_list_when_removing", async () => {
    const github = await start();

    await changeRepoList(github, { ...DEEP_REPO, githubListId: fake.listNamed("Darkest Timeline").id, change: "remove" });

    expect(listsHolding("R_1140")).toEqual(["Paintball"]);
  });

  test("changeRepoList_lands_both_changes_when_two_run_at_once_for_one_repo", async () => {
    // Regression guarded: two changes to one repo both read the old set, and the
    // second write replaced the first, so one List change vanished.
    const github = await start();

    await Promise.all([
      changeRepoList(github, { ...DEEP_REPO, githubListId: fake.listNamed("Troy and Abed in the Morning").id, change: "add" }),
      changeRepoList(github, { ...DEEP_REPO, githubListId: fake.listNamed("Pillow Fort").id, change: "add" }),
    ]);

    expect(listsHolding("R_1140")).toEqual(["Darkest Timeline", "Paintball", "Pillow Fort", "Troy and Abed in the Morning"]);
  });

  test("changeRepoList_writes_nothing_when_the_repo_is_already_in_the_list", async () => {
    const github = await start();

    await changeRepoList(github, { ...DEEP_REPO, githubListId: fake.listNamed("Paintball").id, change: "add" });

    expect(fake.writes).toEqual([]);
  });

  test("changeRepoList_raises_404_and_changes_nothing_when_the_list_was_deleted_on_github", async () => {
    const github = await start();
    const change = changeRepoList(github, { ...DEEP_REPO, githubListId: "UL_gone", change: "add" });

    await expect(change).rejects.toSatisfy((error) => error instanceof GitHubError && error.status === 404);
    expect(listsHolding("R_1140")).toEqual(["Darkest Timeline", "Paintball"]);
  });

  test("changeRepoList_leaves_membership_unchanged_and_keeps_working_when_github_fails_a_write", async () => {
    const github = await start();
    fake.failNext("updateUserListsForItem");

    await expect(
      changeRepoList(github, { ...DEEP_REPO, githubListId: fake.listNamed("Pillow Fort").id, change: "add" }),
    ).rejects.toBeInstanceOf(GitHubError);
    expect(listsHolding("R_1140")).toEqual(["Darkest Timeline", "Paintball"]);

    await changeRepoList(github, { ...DEEP_REPO, githubListId: fake.listNamed("Pillow Fort").id, change: "add" });
    expect(listsHolding("R_1140")).toEqual(["Darkest Timeline", "Paintball", "Pillow Fort"]);
  });
});

describe("createGitHubClient", () => {
  test("createGitHubClient_says_github_cant_be_reached_instead_of_fetch_failed_when_offline", async () => {
    // Regression guarded: the error toast read "fetch failed" when GitHub was unreachable.
    const github = await start();
    await fake.close();

    const error = await github.graphql("query { viewer { login } }").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(GitHubError);
    expect((error as GitHubError).message).toBe("GitHub can't be reached. Check your internet connection.");
  });
});

describe("readStars", () => {
  const PAGE = (page: number) => `/user/starred?per_page=100&page=${page}`;

  /** `github`, with each star page passed through `answer` first; null lets the page through. */
  function onPage(github: GitHubClient, answer: (path: string) => Response | null | void): GitHubClient {
    return { ...github, get: async (path, accept) => answer(path) ?? github.get(path, accept) };
  }

  async function manyStars(): Promise<GitHubClient> {
    fake = await startFakeGitHub({ repoCount: 1250, lists: [] });
    return createGitHubClient("fake-token", fake.url);
  }

  const idsInOrder = () => fake.starred().map((repo) => repo.databaseId);

  test("readStars_returns_every_star_once_newest_first_with_the_fields_the_app_stores", async () => {
    const stars = await readStars(await manyStars());

    expect(stars.map((edge) => edge.node.databaseId)).toEqual(idsInOrder());
    const slow: StarredEdge[] = [];
    for await (const edges of starredPages(createGitHubClient("fake-token", fake.url))) slow.push(...edges);
    expect(stars[0]).toEqual({ ...slow[0], node: { ...slow[0].node, latestRelease: undefined } });
  });

  test("readStars_reads_a_failed_page_again", async () => {
    const github = await manyStars();
    let failed = false;
    const stars = await readStars(onPage(github, (path) => {
      if (path !== PAGE(7) || failed) return null;
      failed = true;
      return new Response("{}", { status: 502 });
    }));

    expect(stars.map((edge) => edge.node.databaseId)).toEqual(idsInOrder());
  });

  test("readStars_reads_the_slow_way_when_a_page_keeps_failing", async () => {
    const github = await manyStars();
    const stars = await readStars(onPage(github, (path) => (path === PAGE(7) ? new Response("{}", { status: 502 }) : null)));

    expect(stars.map((edge) => edge.node.databaseId)).toEqual(idsInOrder());
  });

  test("readStars_misses_no_star_when_another_is_unstarred_during_the_read", async () => {
    // Unstarring moves every later star up a place, so the first of page 2 lands on page 1, already read.
    const github = await manyStars();
    const stars = await readStars(onPage(github, (path) => {
      if (path === PAGE(2)) fake.repos[0].starredAt = null;
    }));

    expect(stars.map((edge) => edge.node.databaseId)).toEqual(idsInOrder());
  });

  test("readStars_lists_no_star_twice_when_one_is_added_during_the_read", async () => {
    const github = await manyStars();
    fake.repos[600].starredAt = null;
    const stars = await readStars(onPage(github, (path) => {
      if (path === PAGE(2)) fake.repos[600].starredAt = "2026-12-01T00:00:00Z";
    }));

    const ids = stars.map((edge) => edge.node.databaseId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(1249);
  });

  test("readStars_stops_with_a_reason_and_no_more_calls_when_the_rate_limit_is_used_up", async () => {
    const github = await manyStars();
    let calls = 0;
    const limited = onPage(github, () => {
      calls++;
      return new Response("{}", { status: 403, headers: { "x-ratelimit-remaining": "0" } });
    });

    await expect(readStars(limited)).rejects.toThrow("GitHub's rate limit is used up for now and resets within an hour.");
    expect(calls).toBe(1);
  });
});
