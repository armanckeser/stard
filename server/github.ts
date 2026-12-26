// Every GitHub call that writes or reads with the user's token, shared by the
// self-host server (index.ts) and the npx CLI's localhost server (cli/). The
// Docker image is built from server/ alone, so this imports nothing outside it.
import { SELF_REPO } from "./self-repo.ts";
import { HEALTH_BATCH_QUERY, type HealthBatchData } from "./health.ts";
import { fetchViewerLists, type GitHubList, type RepoListChange } from "./github-lists.ts";
import { findSimilar, readmeLead, type SearchItem, type SimilarRepo, type SimilarSource } from "./similar.ts";

// Points both servers at a fake GitHub for testing writes without touching a
// real account (scripts/fake-github.ts).
const DEFAULT_API_URL = "https://api.github.com";

export class GitHubError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type GraphQLResponse<TData> = { data?: TData; errors?: { message: string }[]; message?: string };

export type GitHubClient = {
  graphql: <TData>(query: string, variables?: Record<string, unknown>) => Promise<TData>;
  rest: (method: string, path: string) => Promise<void>;
  /** A GET whose response the caller reads, headers included; throws only when GitHub can't be reached. */
  get: (path: string, accept?: string) => Promise<Response>;
};

export function createGitHubClient(token: string, apiUrl: string = process.env.GITHUB_API_URL ?? DEFAULT_API_URL): GitHubClient {
  const headers = { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "github-stars-organizer" };
  // fetch rejects with a bare "fetch failed" when GitHub can't be reached at all,
  // which is what the person would otherwise see in the error toast.
  const request = (url: string, init: RequestInit) => fetch(url, init).catch(() => {
    throw new GitHubError(502, "GitHub can't be reached. Check your internet connection.");
  });
  return {
    async graphql<TData>(query: string, variables?: Record<string, unknown>): Promise<TData> {
      const response = await request(`${apiUrl}/graphql`, { method: "POST", headers, body: JSON.stringify({ query, variables }) });
      const json = (await response.json().catch(() => ({}))) as GraphQLResponse<TData>;
      if (!response.ok) throw new GitHubError(response.status, json.message ?? `GitHub returned ${response.status}.`);
      if (json.errors?.length) throw new GitHubError(502, json.errors[0].message);
      // GitHub sometimes answers 200 with an empty body when it is overloaded.
      if (json.data == null) throw new GitHubError(502, "GitHub sent an empty answer. Try again in a minute.");
      return json.data;
    },
    get(path: string, accept = "application/vnd.github+json"): Promise<Response> {
      return request(`${apiUrl}${path}`, { headers: { ...headers, Accept: accept } });
    },
    async rest(method: string, path: string): Promise<void> {
      const response = await request(`${apiUrl}${path}`, { method, headers });
      if (!response.ok) {
        const json = (await response.json().catch(() => ({}))) as { message?: string };
        throw new GitHubError(response.status, json.message ?? `GitHub returned ${response.status}.`);
      }
    },
  };
}

export type StarredRepoNode = {
  databaseId: number;
  id: string;
  name: string;
  nameWithOwner: string;
  owner: { login: string };
  description: string | null;
  url: string;
  homepageUrl: string | null;
  primaryLanguage: { name: string } | null;
  stargazerCount: number;
  forkCount: number;
  repositoryTopics: { nodes: { topic: { name: string } }[] };
  isArchived?: boolean;
  pushedAt?: string | null;
  createdAt?: string | null;
  latestRelease?: { publishedAt: string | null } | null;
};

export type StarredEdge = { node: StarredRepoNode; starredAt: string };

type StarredData = {
  viewer: {
    starredRepositories: {
      edges: StarredEdge[];
      pageInfo: { endCursor: string | null; hasNextPage: boolean };
    };
  };
};

const STARRED_REPOS_QUERY = `
  query($first: Int!, $after: String) {
    viewer {
      starredRepositories(first: $first, after: $after, orderBy: {field: STARRED_AT, direction: DESC}) {
        totalCount
        pageInfo { endCursor hasNextPage }
        edges {
          starredAt
          node {
            id databaseId name nameWithOwner owner { login }
            description url homepageUrl
            primaryLanguage { name }
            stargazerCount forkCount
            isArchived pushedAt createdAt
            latestRelease { publishedAt }
            repositoryTopics(first: 10) { nodes { topic { name } } }
          }
        }
      }
    }
  }
`;

/**
 * The viewer's stars through GraphQL, newest first, one page of 100 at a time. The only read with the last
 * release date, but each page takes seconds and waits for the one before; readStars is the fast one.
 */
export async function* starredPages(client: GitHubClient): AsyncGenerator<StarredEdge[]> {
  let after: string | null = null;
  do {
    const data: StarredData = await client.graphql<StarredData>(STARRED_REPOS_QUERY, { first: 100, after });
    const connection = data.viewer.starredRepositories;
    yield connection.edges;
    after = connection.pageInfo.hasNextPage ? connection.pageInfo.endCursor : null;
  } while (after);
}

type RestStar = {
  starred_at: string;
  repo: {
    id: number; node_id: string; name: string; full_name: string; owner: { login: string };
    description: string | null; html_url: string; homepage: string | null; language: string | null;
    stargazers_count: number; forks_count: number; topics?: string[]; archived: boolean;
    pushed_at: string | null; created_at: string | null;
  };
};

function edgeOf({ starred_at, repo }: RestStar): StarredEdge {
  return {
    starredAt: starred_at,
    node: {
      databaseId: repo.id, id: repo.node_id, name: repo.name, nameWithOwner: repo.full_name, owner: { login: repo.owner.login },
      description: repo.description, url: repo.html_url, homepageUrl: repo.homepage || null,
      primaryLanguage: repo.language ? { name: repo.language } : null, stargazerCount: repo.stargazers_count, forkCount: repo.forks_count,
      repositoryTopics: { nodes: (repo.topics ?? []).map((name) => ({ topic: { name } })) },
      isArchived: repo.archived, pushedAt: repo.pushed_at, createdAt: repo.created_at,
    },
  };
}

const RATE_LIMITED = 429;

function isRateLimit(response: Response): boolean {
  return response.status === RATE_LIMITED
    || (response.status === 403 && (response.headers.get("x-ratelimit-remaining") === "0" || response.headers.has("retry-after")));
}

async function starredPage(client: GitHubClient, page: number): Promise<{ edges: StarredEdge[]; lastPage: number }> {
  const response = await client.get(`/user/starred?per_page=100&page=${page}`, "application/vnd.github.star+json");
  if (isRateLimit(response)) throw new GitHubError(RATE_LIMITED, "GitHub's rate limit is used up for now and resets within an hour. Try again then.");
  if (!response.ok) throw new GitHubError(response.status, `GitHub returned ${response.status}.`);
  const lastPage = Number(/[?&]page=(\d+)[^>]*>; rel="last"/.exec(response.headers.get("link") ?? "")?.[1] ?? page);
  return { edges: ((await response.json()) as RestStar[]).map(edgeOf), lastPage };
}

/** The 100 newest stars, in one call. */
export async function newestStars(client: GitHubClient): Promise<StarredEdge[]> {
  return (await starredPage(client, 1)).edges;
}

export async function starCount(client: GitHubClient): Promise<number> {
  const { viewer } = await client.graphql<{ viewer: { starredRepositories: { totalCount: number } } }>(
    "query { viewer { starredRepositories { totalCount } } }",
  );
  return viewer.starredRepositories.totalCount;
}

const PAGES_AT_ONCE = 10;

async function starsByPage(client: GitHubClient): Promise<StarredEdge[]> {
  // One page failing among many is common enough on a big account to be worth a second try.
  const read = (page: number) => starredPage(client, page).catch((error: unknown) => {
    if (error instanceof GitHubError && error.status === RATE_LIMITED) throw error;
    return starredPage(client, page);
  });
  const first = await read(1);
  const pages = [first.edges];
  for (let next = 2; next <= first.lastPage; next += PAGES_AT_ONCE) {
    const count = Math.min(PAGES_AT_ONCE, first.lastPage - next + 1);
    const batch = await Promise.all(Array.from({ length: count }, (_, index) => read(next + index)));
    pages.push(...batch.map((page) => page.edges));
  }
  // A star added during the read pushes the last row of a page onto the next one too.
  return [...new Map(pages.flat().map((edge) => [edge.node.databaseId, edge])).values()];
}

/**
 * Every star of the viewer, newest first, or an error; never a part of them, because callers delete what is missing.
 *
 * Reads REST pages side by side. The count is read before them: fewer rows than that means a repo slipped between two
 * pages when another was unstarred, or REST hides one from this token. Then, or when REST refuses the token, the
 * slower one-page-at-a-time read decides.
 */
export async function readStars(client: GitHubClient): Promise<StarredEdge[]> {
  const count = await starCount(client);
  try {
    const stars = await starsByPage(client);
    if (stars.length >= count) return stars;
  } catch (error) {
    if (error instanceof GitHubError && error.status === RATE_LIMITED) throw error;
    console.warn("Reading stars side by side failed, so reading them one page at a time:", error);
  }
  const stars: StarredEdge[] = [];
  for await (const edges of starredPages(client)) stars.push(...edges);
  return stars;
}

export function topicsOf(node: StarredRepoNode): string {
  return node.repositoryTopics.nodes.map((t) => t.topic.name).join(",");
}

export async function fetchHealthNodes(client: GitHubClient, nodeIds: string[]): Promise<HealthBatchData> {
  return client.graphql<HealthBatchData>(HEALTH_BATCH_QUERY, { ids: nodeIds });
}

export async function createList(client: GitHubClient, name: string, description: string | null, isPrivate = false): Promise<string> {
  const data = await client.graphql<{ createUserList: { list: { id: string } } }>(
    `mutation($input: CreateUserListInput!) { createUserList(input: $input) { list { id } } }`,
    { input: { name, description: description ?? "", isPrivate } },
  );
  return data.createUserList.list.id;
}

export async function updateList(client: GitHubClient, listId: string, changes: { name?: string; description?: string | null }): Promise<void> {
  const input: Record<string, unknown> = { listId };
  if (changes.name !== undefined) input.name = changes.name;
  if (changes.description !== undefined) input.description = changes.description ?? "";
  await client.graphql(`mutation($input: UpdateUserListInput!) { updateUserList(input: $input) { list { id } } }`, { input });
}

export async function deleteList(client: GitHubClient, listId: string): Promise<void> {
  await client.graphql(`mutation($input: DeleteUserListInput!) { deleteUserList(input: $input) { user { id } } }`, { input: { listId } });
}

// One membership write at a time, so two changes to the same repo can't both
// read the old set and the second overwrite the first.
let membershipQueue: Promise<unknown> = Promise.resolve();

function withListLock<T>(write: () => Promise<T>): Promise<T> {
  const run = membershipQueue.catch(() => undefined).then(write);
  membershipQueue = run;
  return run;
}

const SET_REPO_LISTS = `mutation($input: UpdateUserListsForItemInput!) { updateUserListsForItem(input: $input) { user { id } } }`;

function listsHolding(lists: GitHubList[], repoGithubId: number): string[] {
  return lists.filter((list) => list.repos.some((repo) => repo.githubId === repoGithubId)).map((list) => list.id);
}

/**
 * Adds a repo to one List, or removes it from one, leaving its other Lists alone.
 *
 * updateUserListsForItem replaces a repo's whole set of Lists, and GitHub has no
 * field listing the Lists a repo is in. So this re-reads every List from GitHub
 * right before writing, rather than trusting a local copy that may be stale or
 * cut short, changes the one List, and sends the full set back.
 *
 * Returns the repo's Lists after the change.
 */
export function changeRepoList(client: GitHubClient, request: RepoListChange): Promise<string[]> {
  return withListLock(async () => {
    const lists = await fetchViewerLists(client.graphql);
    const target = lists.find((list) => list.id === request.githubListId);
    const current = listsHolding(lists, request.repoGithubId);
    if (!target) {
      if (request.change === "remove") return current;
      throw new GitHubError(404, "That List no longer exists on GitHub.");
    }
    const has = current.includes(target.id);
    if ((request.change === "add") === has) return current;
    const next = request.change === "add" ? [...current, target.id] : current.filter((id) => id !== target.id);
    await client.graphql(SET_REPO_LISTS, { input: { itemId: request.repoNodeId, listIds: next } });
    return next;
  });
}

export type ListAddition = { repoNodeId: string; repoGithubId: number; fullName: string; githubListId: string };
export type FailedWrite = { what: string; reason: string };

/**
 * Adds many repos to Lists in one pass, for a restore: reads every List once,
 * then writes each repo's set once (its current Lists plus the new ones), all
 * under the same lock as changeRepoList so nothing interleaves.
 */
export function addReposToLists(client: GitHubClient, additions: ListAddition[]): Promise<FailedWrite[]> {
  return withListLock(async () => {
    const lists = await fetchViewerLists(client.graphql);
    const byRepo = new Map<number, ListAddition[]>();
    for (const addition of additions) byRepo.set(addition.repoGithubId, [...(byRepo.get(addition.repoGithubId) ?? []), addition]);
    const failed: FailedWrite[] = [];
    for (const [repoGithubId, repoAdditions] of byRepo) {
      const current = listsHolding(lists, repoGithubId);
      const next = [...new Set([...current, ...repoAdditions.map((addition) => addition.githubListId)])];
      if (next.length === current.length) continue;
      try {
        await client.graphql(SET_REPO_LISTS, { input: { itemId: repoAdditions[0].repoNodeId, listIds: next } });
      } catch (error) {
        failed.push({ what: `Add ${repoAdditions[0].fullName} to its Lists`, reason: error instanceof Error ? error.message : String(error) });
      }
    }
    return failed;
  });
}

export async function addStar(client: GitHubClient, repoNodeId: string): Promise<void> {
  await client.graphql(`mutation($input: AddStarInput!) { addStar(input: $input) { starrable { id } } }`, { input: { starrableId: repoNodeId } });
}

// Stard's own repo, for the "Star Stard" button. Fixed so the
// route can't be used to star anything else.
export { SELF_REPO } from "./self-repo.ts";

export async function starSelf(client: GitHubClient): Promise<void> {
  await client.rest("PUT", `/user/starred/${SELF_REPO.owner}/${SELF_REPO.name}`);
}

export async function unstar(client: GitHubClient, owner: string, name: string): Promise<void> {
  await client.rest("DELETE", `/user/starred/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`);
}

export type TokenInfo = {
  login: string;
  /** The classic token's scopes; null for tokens that don't list them (fine-grained, GitHub App). */
  scopes: string[] | null;
};

// GitHub lists a classic token's scopes in a header on any authenticated call.
export async function tokenInfo(client: GitHubClient): Promise<TokenInfo> {
  const response = await client.get("/user");
  const json = (await response.json().catch(() => ({}))) as { login?: string; message?: string };
  if (!response.ok) throw new GitHubError(response.status, json.message ?? `GitHub returned ${response.status}.`);
  const header = response.headers.get("x-oauth-scopes");
  return { login: json.login ?? "", scopes: header === null ? null : header.split(",").map((s) => s.trim()).filter(Boolean) };
}

const SEARCH_PAGE_SIZE = 30;

export async function searchRepositories(client: GitHubClient, q: string, sort: "stars" | "best-match"): Promise<SearchItem[]> {
  const params = new URLSearchParams({ q, per_page: String(SEARCH_PAGE_SIZE) });
  if (sort === "stars") params.set("sort", "stars");
  const response = await client.get(`/search/repositories?${params}`);
  const json = (await response.json().catch(() => ({}))) as { items?: SearchItem[]; message?: string };
  if (response.status === 403 || response.status === 429) {
    throw new GitHubError(429, "GitHub allows 30 searches a minute. Try again in a minute.");
  }
  if (!response.ok) throw new GitHubError(response.status, json.message ?? `GitHub returned ${response.status}.`);
  return json.items ?? [];
}

/** The README's opening prose, or null when the repo has none. */
export async function readmeOpening(client: GitHubClient, fullName: string): Promise<string | null> {
  const response = await client.get(`/repos/${fullName}/readme`, "application/vnd.github.raw");
  if (!response.ok) return null;
  return readmeLead(await response.text());
}

// One README read (the core API's 5,000 an hour) and up to three searches.
export async function similarTo(client: GitHubClient, source: SimilarSource): Promise<SimilarRepo[]> {
  const readme = await readmeOpening(client, source.full_name);
  return findSimilar({ ...source, readme }, (q, sort) => searchRepositories(client, q, sort));
}
