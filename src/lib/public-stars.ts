// Someone's public stars, read from GitHub by the browser without signing in: 60 requests an
// hour per address.

export type RestStar = {
  starred_at: string;
  repo: {
    id: number; node_id: string; name: string; full_name: string; owner: { login: string };
    description: string | null; html_url: string; homepage: string | null; language: string | null;
    stargazers_count: number; forks_count: number; topics?: string[]; archived: boolean;
    pushed_at: string | null; created_at: string | null;
  };
};

/** One page of someone's public stars, newest first unless `order` is "oldest". */
export async function readPage(username: string, page: number, order: "newest" | "oldest" = "newest"): Promise<{ stars: RestStar[]; lastPage: number }> {
  const response = await fetch(
    `https://api.github.com/users/${encodeURIComponent(username)}/starred?per_page=100&page=${page}${order === "oldest" ? "&sort=created&direction=asc" : ""}`,
    { headers: { Accept: "application/vnd.github.star+json" } },
  );
  if (response.status === 404) throw new Error(`No GitHub user called ${username}.`);
  if (response.status === 403 || response.status === 429) {
    throw new Error("GitHub's limit for signed-out requests is 60 an hour. Try again later, or self-host it.");
  }
  if (!response.ok) throw new Error(`GitHub returned ${response.status}.`);
  const lastPage = Number(/[?&]page=(\d+)[^>]*>; rel="last"/.exec(response.headers.get("link") ?? "")?.[1] ?? page);
  return { stars: (await response.json()) as RestStar[], lastPage };
}
