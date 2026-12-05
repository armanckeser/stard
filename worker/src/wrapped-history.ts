import type { History, HistoryWeek, Target } from "../../server/wrapped-deck.ts";

// Stargazer history for the Wrapped deck (server/wrapped-deck.ts). GitHub answers 30
// weeks a page, newest first, so a star from early in the year needs two pages. Histories
// are kept in D1 for a week, shared by everyone's Wrapped: a popular repo is read once for
// all the people who starred it, and the stars someone had ahead of them never change.

const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;
const PAGE_WEEKS = 30;
export const HISTORY_KEPT_FOR = 7 * DAY_MS;

/** Where histories are kept: D1's star_history table, or nothing (every Wrapped reads GitHub). */
export type HistoryStore = {
  read: (names: string[]) => Promise<{ name: string; history: History; readAt: number }[]>;
  keep: (rows: { name: string; history: History }[], readAt: number) => Promise<void>;
};

export function d1HistoryStore(db: D1Database): HistoryStore {
  return {
    read: async (names) => {
      if (names.length === 0) return [];
      const { results } = await db
        .prepare(`SELECT name, history, read_at FROM star_history WHERE name IN (${names.map(() => "?").join(", ")})`)
        .bind(...names.map((name) => name.toLowerCase()))
        .all<{ name: string; history: string; read_at: number }>();
      return results.map((row) => ({ name: row.name, history: JSON.parse(row.history) as History, readAt: row.read_at }));
    },
    keep: async (rows, readAt) => {
      if (rows.length === 0) return;
      const write = db.prepare("INSERT INTO star_history (name, history, read_at) VALUES (?, ?, ?) ON CONFLICT (name) DO UPDATE SET history = excluded.history, read_at = excluded.read_at");
      await db.batch(rows.map((row) => write.bind(row.name.toLowerCase(), JSON.stringify(row.history), readAt)));
    },
  };
}

/** Sunday 00:00 UTC of the week `ms` falls in; 1970-01-01 was a Thursday. */
const weekOf = (ms: number) => {
  const day = Math.floor(ms / DAY_MS);
  return (day - ((day + 4) % 7)) * DAY_MS;
};

/** How many pages, newest first, reach back to a star at `at`. */
export const pagesFor = (at: number, now: number) => Math.floor((weekOf(now) - weekOf(at)) / (PAGE_WEEKS * WEEK_MS)) + 1;

// GitHub's REST budget is separate from GraphQL's. Once a reply says it ran out, no
// history is asked for until the reset, and the slides that need history are left out.
let restPausedUntil = 0;

async function readPage(token: string, repo: string, page: number, now: number): Promise<HistoryWeek[] | null> {
  if (now < restPausedUntil) return null;
  try {
    const response = await fetch(`https://api.github.com/repos/${repo}/stargazers/history${page > 1 ? `?page=${page}` : ""}`, {
      headers: { Authorization: `bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "stars-demo-lists" },
    });
    if (response.status === 403 || response.status === 429) restPausedUntil = Number(response.headers.get("x-ratelimit-reset") ?? 0) * 1000 || now + 10 * 60_000;
    if (response.status !== 200) return null;
    const weeks = (await response.json()) as unknown;
    return Array.isArray(weeks) ? (weeks as HistoryWeek[]) : null;
  } catch {
    return null;
  }
}

/** `pages` pages of a repo's history, or null when any of them failed. */
async function readHistory(token: string, target: Target, pages: number, now: number): Promise<History | null> {
  const read = await Promise.all(Array.from({ length: pages }, (_, i) => readPage(token, target.name, i + 1, now)));
  if (read.some((page) => page === null)) return null;
  const weeks = read.flatMap((page) => page!);
  // A short page is the repo's first star's page: the weeks hold every star.
  const complete = read.some((page) => page!.length < PAGE_WEEKS);
  return { weeks, total: target.stars, from: complete || weeks.length === 0 ? 0 : Math.min(...weeks.map((w) => w.week)) * 1000 };
}

/**
 * Histories for `targets`, most wanted first: kept ones that reach back to the star cost
 * nothing, and the rest are read from GitHub while `room` subrequests last, one-page reads
 * first.
 */
export async function readHistories(token: string, targets: Target[], now: number, room: number, store?: HistoryStore): Promise<Map<string, History>> {
  const kept = new Map<string, History>();
  const rows = store ? await store.read(targets.map((t) => t.name)).catch((error) => (console.error(error), [])) : [];
  for (const row of rows) if (now - row.readAt < HISTORY_KEPT_FOR) kept.set(row.name, row.history);

  const out = new Map<string, History>();
  const asks: { target: Target; pages: number }[] = [];
  let left = room;
  const unread: { target: Target; pages: number }[] = [];
  for (const target of targets) {
    const history = kept.get(target.name.toLowerCase());
    if (history && target.at >= history.from) out.set(target.name, history);
    else unread.push({ target, pages: pagesFor(target.at, now) });
  }
  // One-page reads first: they cost half, and a recent star is as likely the early call as an old one.
  for (const ask of unread.sort((a, b) => a.pages - b.pages)) {
    if (ask.pages > left) continue;
    left -= ask.pages;
    asks.push(ask);
  }
  const read = await Promise.all(asks.map(({ target, pages }) => readHistory(token, target, pages, now)));
  const fresh = asks.flatMap(({ target }, i) => (read[i] ? [{ name: target.name, history: read[i] }] : []));
  for (const { name, history } of fresh) out.set(name, history);
  if (store) await store.keep(fresh, now).catch((error) => console.error(error));
  return out;
}
