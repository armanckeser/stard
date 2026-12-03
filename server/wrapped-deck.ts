// The Wrapped story deck's numbers: what someone's 2026 stars did after they starred
// them. Pure: starred edges and GitHub's weekly stargazer history in, slide data out.
// The Worker reads both (worker/src/wrapped.ts); server/wrapped-slides.ts draws them.
//
// GitHub's `GET /repos/{owner}/{repo}/stargazers/history` answers the last ~30 weeks as
// [{ week (unix seconds), total, days[7] }]. A repo's stars at the moment someone
// starred = stars now - every star in the window + the stars before that moment, and
// only when the star falls inside the window.

import { EARLY_DAYS, WRAPPED_YEAR, type StarEdge } from "./wrapped.ts";

export type HistoryWeek = { week: number; total: number; days: number[] };

const DAY_MS = 86_400_000;
/** History is read for this many of the year's most-starred picks. */
export const HISTORY_PICKS = 40;
/** A pick passes this many stars to count as "passed 10k". */
const BIG = 10_000;
/** "Ahead of" needs the user ahead of at least this share of stargazers. */
const AHEAD_MIN = 0.9;
/** The early-find fallback needs this many stars today. */
const DAY_MIN_STARS = 5000;
/** A single pick's growth must reach this to be worth a slide. */
const GROWTH_MIN = 1.2;

export type Bar = { name: string; then: number; now: number; x: number };
export type Taste = { passed: number; grew: number; bars: Bar[] };
export type Called =
  | { kind: "curve"; fullName: string; pct: number; then: number; now: number; at: number; points: [number, number][] }
  | { kind: "day"; fullName: string; days: number; now: number };

export type DeckData = {
  languageCount: number;
  early: number;
  taste: Taste | null;
  called: Called | null;
  /** Owners of the biggest starred repos, biggest first, the user left out. */
  owners: { login: string; avatarUrl: string }[];
};

const inYear = (edges: StarEdge[], year: number) => edges.filter((e) => new Date(e.starredAt).getUTCFullYear() === year);
const notOwn = (edges: StarEdge[], login: string) => edges.filter((e) => e.node.nameWithOwner.split("/")[0].toLowerCase() !== login.toLowerCase());

/** The repos whose history is worth reading: the year's biggest picks that aren't the user's own. */
export function historyTargets(edges: StarEdge[], login: string, year = WRAPPED_YEAR): string[] {
  return notOwn(inYear(edges, year), login)
    .sort((a, b) => b.node.stargazerCount - a.node.stargazerCount)
    .slice(0, HISTORY_PICKS)
    .map((e) => e.node.nameWithOwner);
}

/** Stars per day, oldest first, as [day start ms, stars]. */
const daily = (weeks: HistoryWeek[]): [number, number][] =>
  weeks.flatMap((w) => w.days.map((n, i): [number, number] => [(w.week + i * 86_400) * 1000, n])).sort((a, b) => a[0] - b[0]);

type Covered = { edge: StarEdge; at: number; then: number; now: number; days: [number, number][]; sum: number };

export function deckData(edges: StarEdge[], login: string, histories: Map<string, HistoryWeek[]>, now: number, year = WRAPPED_YEAR): DeckData {
  const year_ = inYear(edges, year);
  const picks = notOwn(year_, login);
  const languageCount = new Set(year_.map((e) => e.node.primaryLanguage?.name).filter(Boolean)).size;
  const early = year_.filter((e) => {
    const d = (Date.parse(e.starredAt) - Date.parse(e.node.createdAt)) / DAY_MS;
    return d >= 0 && d <= EARLY_DAYS;
  }).length;

  const covered: Covered[] = [];
  for (const edge of picks) {
    const weeks = histories.get(edge.node.nameWithOwner);
    if (!weeks?.length) continue;
    const days = daily(weeks);
    const at = Date.parse(edge.starredAt);
    if (at < days[0][0]) continue;
    const sum = days.reduce((a, d) => a + d[1], 0);
    const before = days.filter((d) => d[0] < at).reduce((a, d) => a + d[1], 0);
    const nowStars = edge.node.stargazerCount;
    const then = nowStars - sum + before;
    if (then < 1 || then > nowStars) continue;
    covered.push({ edge, at, then, now: nowStars, days, sum });
  }

  const bar = (c: Covered): Bar => ({ name: c.edge.node.nameWithOwner, then: c.then, now: c.now, x: c.now / c.then });
  const bars = covered.map(bar).sort((a, b) => b.x - a.x);
  const passedOnes = bars.filter((b) => b.then < BIG && b.now >= BIG);
  let taste: Taste | null = null;
  if (passedOnes.length >= 2) {
    const grew = passedOnes.reduce((a, b) => a + b.now, 0) / passedOnes.reduce((a, b) => a + b.then, 0);
    taste = { passed: passedOnes.length, grew, bars: bars.slice(0, 4) };
  } else if (bars[0] && bars[0].x >= GROWTH_MIN) taste = { passed: 0, grew: bars[0].x, bars: bars.slice(0, 4) };

  let called: Called | null = null;
  const best = covered.filter((c) => c.now >= BIG).sort((a, b) => b.then / b.now - a.then / a.now).pop();
  if (best && 1 - best.then / best.now >= AHEAD_MIN) {
    const created = Date.parse(best.edge.node.createdAt);
    const points: [number, number][] = [];
    let count = best.now - best.sum;
    for (const [t, n] of best.days) {
      count += n;
      // The curve starts where the repo does, so a repo younger than the window has no flat run-up.
      if (t + DAY_MS > created && t <= now) points.push([t, count]);
    }
    called = { kind: "curve", fullName: best.edge.node.nameWithOwner, pct: 1 - best.then / best.now, then: best.then, now: best.now, at: best.at, points };
  } else {
    const days = (e: StarEdge) => Math.max(0, Math.floor((Date.parse(e.starredAt) - Date.parse(e.node.createdAt)) / DAY_MS));
    const find = picks
      .filter((e) => e.node.stargazerCount >= DAY_MIN_STARS && days(e) <= EARLY_DAYS)
      .sort((a, b) => b.node.stargazerCount / (days(b) + 1) - a.node.stargazerCount / (days(a) + 1))[0];
    if (find) called = { kind: "day", fullName: find.node.nameWithOwner, days: days(find), now: find.node.stargazerCount };
  }

  const owners: DeckData["owners"] = [];
  for (const e of [...picks].sort((a, b) => b.node.stargazerCount - a.node.stargazerCount)) {
    const owner = e.node.owner;
    if (!owner || owners.some((o) => o.login === owner.login)) continue;
    owners.push(owner);
    if (owners.length === 9) break;
  }
  return { languageCount, early, taste, called, owners };
}
