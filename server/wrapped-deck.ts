// The Wrapped story deck's numbers: what someone's 2026 stars did after they starred
// them. Pure: starred edges and GitHub's weekly stargazer history in, slide data out.
// The Worker reads both (worker/src/wrapped.ts); server/wrapped-slides.ts draws them.
//
// GitHub's `GET /repos/{owner}/{repo}/stargazers/history` answers 30 weeks a page, newest
// first, as [{ week (unix seconds), total, days[7] }], back to the repo's first star. A
// repo's stars at the moment someone starred = stars when read - every star in the weeks
// read + the stars before that moment, and only when the star falls inside those weeks.

import { EARLY_DAYS, WRAPPED_YEAR, type StarEdge } from "./wrapped.ts";

export type HistoryWeek = { week: number; total: number; days: number[] };
/** The weeks read, newest pages first; the repo's stars when they were read; and from when (epoch ms) the weeks hold every star, 0 back to the first. */
export type History = { weeks: HistoryWeek[]; total: number; from: number };

const DAY_MS = 86_400_000;
/** History is wanted for at most this many picks: D1 binds at most 100 values a query. */
export const HISTORY_PICKS = 90;
/** An early call needs this many stars today. */
export const CALL_MIN = 1000;
/** A pick passes this many stars to count as "passed 10k". */
const BIG = 10_000;
/** "Ahead of" needs the user ahead of at least this share of stargazers. */
export const AHEAD_MIN = 0.9;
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

export const inYear = (edges: StarEdge[], year: number) => edges.filter((e) => new Date(e.starredAt).getUTCFullYear() === year);
export const notOwn = (edges: StarEdge[], login: string) => edges.filter((e) => e.node.nameWithOwner.split("/")[0].toLowerCase() !== login.toLowerCase());

export type Target = { name: string; at: number; stars: number };

/**
 * The repos whose history is worth reading, most wanted first: early-call candidates (now
 * at CALL_MIN+ stars, starred a day or more after being made), the least of the repo's life
 * gone by when starred first, then the year's biggest picks. The user's own repos are left
 * out. The share of life is a rough guess at earliness, since repos grow in bursts: the
 * Worker reads what its budget allows and keeps it, so the guess matters less each day.
 */
export function historyTargets(edges: StarEdge[], login: string, now: number, year = WRAPPED_YEAR): Target[] {
  const picks = notOwn(inYear(edges, year), login);
  const age = (e: StarEdge, at: number) => at - Date.parse(e.node.createdAt);
  const lived = (e: StarEdge) => age(e, Date.parse(e.starredAt)) / Math.max(DAY_MS, age(e, now));
  const early = picks.filter((e) => e.node.stargazerCount >= CALL_MIN && age(e, Date.parse(e.starredAt)) >= DAY_MS).sort((a, b) => lived(a) - lived(b));
  const big = [...picks].sort((a, b) => b.node.stargazerCount - a.node.stargazerCount);
  return [...new Set([...early, ...big])].slice(0, HISTORY_PICKS).map((e) => ({ name: e.node.nameWithOwner, at: Date.parse(e.starredAt), stars: e.node.stargazerCount }));
}

/** Stars per day, oldest first, as [day start ms, stars]. */
const daily = (weeks: HistoryWeek[]): [number, number][] =>
  weeks.flatMap((w) => w.days.map((n, i): [number, number] => [(w.week + i * 86_400) * 1000, n])).sort((a, b) => a[0] - b[0]);

/**
 * Where someone's star sits among a repo's stargazers. `then` counts the stars through the
 * star's own day, the latest place the star can hold; `before` counts the days before
 * that, the earliest; `launch` is a star on a day with none before.
 */
export type Position = { edge: StarEdge; at: number; then: number; before: number; now: number; launch: boolean; days: [number, number][]; base: number };

/** The positions history can tell, for the picks whose star falls in the weeks read. */
export function positionsOf(picks: StarEdge[], histories: Map<string, History>): Position[] {
  const out: Position[] = [];
  for (const edge of picks) {
    const history = histories.get(edge.node.nameWithOwner);
    if (!history?.weeks.length) continue;
    const at = Date.parse(edge.starredAt);
    if (at < history.from) continue;
    const days = daily(history.weeks);
    const base = history.total - days.reduce((a, d) => a + d[1], 0);
    const day = Math.floor(at / DAY_MS) * DAY_MS;
    const upTo = (end: number) => base + days.filter((d) => d[0] < end).reduce((a, d) => a + d[1], 0);
    const then = upTo(day + DAY_MS);
    const before = upTo(day);
    const now = edge.node.stargazerCount;
    if (then < 1 || then > now) continue;
    out.push({ edge, at, then, before, now, launch: before === 0, days, base });
  }
  return out;
}

export function deckData(edges: StarEdge[], login: string, histories: Map<string, History>, now: number, year = WRAPPED_YEAR): DeckData {
  const year_ = inYear(edges, year);
  const picks = notOwn(year_, login);
  const languageCount = new Set(year_.map((e) => e.node.primaryLanguage?.name).filter(Boolean)).size;
  const early = year_.filter((e) => {
    const d = (Date.parse(e.starredAt) - Date.parse(e.node.createdAt)) / DAY_MS;
    return d >= 0 && d <= EARLY_DAYS;
  }).length;

  const covered = positionsOf(picks, histories);

  const bar = (c: Position): Bar => ({ name: c.edge.node.nameWithOwner, then: c.then, now: c.now, x: c.now / c.then });
  const bars = covered.map(bar).sort((a, b) => b.x - a.x);
  const passedOnes = bars.filter((b) => b.then < BIG && b.now >= BIG);
  let taste: Taste | null = null;
  if (passedOnes.length >= 2) {
    const grew = passedOnes.reduce((a, b) => a + b.now, 0) / passedOnes.reduce((a, b) => a + b.then, 0);
    taste = { passed: passedOnes.length, grew, bars: bars.slice(0, 4) };
  } else if (bars[0] && bars[0].x >= GROWTH_MIN) taste = { passed: 0, grew: bars[0].x, bars: bars.slice(0, 4) };

  let called: Called | null = null;
  // A launch-day star is left out: a repo that was private until launch has none before that day, so being early there is luck.
  const best = covered.filter((c) => c.now >= CALL_MIN && !c.launch).sort((a, b) => a.then / a.now - b.then / b.now)[0];
  if (best && 1 - best.then / best.now >= AHEAD_MIN) {
    const created = Date.parse(best.edge.node.createdAt);
    const points: [number, number][] = [];
    let count = best.base;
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
