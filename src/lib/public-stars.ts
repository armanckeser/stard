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

type Order = "newest" | "oldest";
export type StarPage = { stars: RestStar[]; lastPage: number };

const KEPT_FOR = 10 * 60 * 1000;
const PREFIX = "stard.stars|";
const reads = new Map<string, { at: number; page: Promise<StarPage> }>();

/**
 * One page of someone's public stars, newest first unless `order` is "oldest". Every screen reads
 * through here, so a page is asked of GitHub once in ten minutes, a refresh of the tab included.
 */
export function readPage(username: string, page: number, order: Order = "newest"): Promise<StarPage> {
  const key = `${PREFIX}${username.toLowerCase()}|${order}|${page}`;
  const known = reads.get(key) ?? stored(key);
  if (known && Date.now() - known.at < KEPT_FOR) {
    reads.set(key, known);
    return known.page;
  }
  const read = { at: Date.now(), page: askGitHub(username, page, order) };
  reads.set(key, read);
  read.page.then(
    (found) => store(key, { at: read.at, page: found }),
    () => reads.delete(key),
  );
  return read.page;
}

function stored(key: string): { at: number; page: Promise<StarPage> } | undefined {
  try {
    const { at, page } = JSON.parse(sessionStorage.getItem(key)!) as { at: number; page: StarPage };
    return { at, page: Promise.resolve(page) };
  } catch {
    return undefined;
  }
}

/** Keeps the last person's stars only: a thousand take over 1 MB, and a tab has about 5. */
function store(key: string, kept: { at: number; page: StarPage }) {
  try {
    const person = key.slice(0, key.indexOf("|", PREFIX.length) + 1);
    for (const old of Object.keys(sessionStorage)) {
      if (old.startsWith(PREFIX) && !old.startsWith(person)) sessionStorage.removeItem(old);
    }
    sessionStorage.setItem(key, JSON.stringify(kept));
  } catch {
    // Full or blocked: a refresh reads these stars again.
  }
}

async function askGitHub(username: string, page: number, order: Order): Promise<StarPage> {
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
  return { stars: ((await response.json()) as RestStar[]).map(onlyUsed), lastPage };
}

/** GitHub sends about 5 KB a star, too much to keep a thousand of. */
function onlyUsed({ starred_at, repo }: RestStar): RestStar {
  return {
    starred_at,
    repo: {
      id: repo.id, node_id: repo.node_id, name: repo.name, full_name: repo.full_name, owner: { login: repo.owner.login },
      description: repo.description, html_url: repo.html_url, homepage: repo.homepage, language: repo.language,
      stargazers_count: repo.stargazers_count, forks_count: repo.forks_count, topics: repo.topics, archived: repo.archived,
      pushed_at: repo.pushed_at, created_at: repo.created_at,
    },
  };
}
