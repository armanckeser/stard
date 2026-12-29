// Early finds: the young repos someone starred in the year, and how their stars grew after.
// Pure: the positions read from GitHub's star history (server/wrapped-deck.ts) in, what the
// Early finds page (src/routes/early.tsx) and Home draw out.

import { CALL_MIN, inYear, notOwn, type History, type Position } from "./wrapped-deck.ts";
import { WRAPPED_YEAR, type StarEdge } from "./wrapped.ts";

const DAY_MS = 86_400_000;
/** A repo counts as young until it is this many days old: "under six months old". */
export const YOUNG_DAYS = 182;
/** How much of a curve is kept: this many days before the star, and at most this many points. */
const DAYS_BEFORE = 60;
const MAX_POINTS = 48;

/** `at` is epoch ms; a point is [days since the star, the repo's stars that day]. */
export type Find = { fullName: string; at: number; then: number; now: number; points: [number, number][] };

/** How old a repo was when someone starred it, in days. */
const ageThen = (edge: StarEdge) => (Date.parse(edge.starredAt) - Date.parse(edge.node.createdAt)) / DAY_MS;

/** How many more finds there may be: young repos whose history wasn't read this time, since a visit reads only so much. */
export const unreadFinds = (edges: StarEdge[], login: string, histories: Map<string, History>, year = WRAPPED_YEAR) =>
  notOwn(inYear(edges, year), login).filter((edge) => edge.node.stargazerCount >= CALL_MIN && ageThen(edge) >= 1 && ageThen(edge) < YOUNG_DAYS && !histories.has(edge.node.nameWithOwner)).length;

/** The share of a repo's stargazers who came after someone. */
export const share = ({ then, now }: Pick<Find, "then" | "now">) => 1 - then / now;
/** Early is ahead of more than half of a repo's stargazers. */
export const isEarly = (find: Find) => share(find) > 0.5;

/** The curve thinned to MAX_POINTS, keeping its first and last days and the day of the star. */
function thin(points: [number, number][]): [number, number][] {
  if (points.length <= MAX_POINTS) return points;
  const step = (points.length - 1) / (MAX_POINTS - 2);
  const kept = new Set(Array.from({ length: MAX_POINTS - 1 }, (_, i) => Math.round(i * step)));
  return points.filter(([day], i) => kept.has(i) || day === 0);
}

/**
 * The finds among someone's positions, the one they were earliest to first. A launch-day star is
 * left out, as the early call leaves it out: a repo that was private until launch has none before
 * that day, so being early there is luck.
 */
export function earlyFinds(positions: Position[], now: number): Find[] {
  return positions
    .filter((p) => p.now >= CALL_MIN && !p.launch && ageThen(p.edge) < YOUNG_DAYS)
    .map((p) => {
      const starDay = Math.floor(p.at / DAY_MS) * DAY_MS;
      const points: [number, number][] = [];
      let stars = p.base;
      for (const [start, count] of p.days) {
        stars += count;
        const day = Math.round((start - starDay) / DAY_MS);
        if (day >= -DAYS_BEFORE && start <= now && stars > 0) points.push([day, stars]);
      }
      return { fullName: p.edge.node.nameWithOwner, at: p.at, then: p.then, now: p.now, points: thin(points) };
    })
    .sort((a, b) => share(b) - share(a));
}

export type Box = { left: number; top: number; right: number; bottom: number };
export type Curve = { find: Find; before: string; after: string; end: { x: number; y: number } };

const TICKS = [1, 3, 10, 30, 100, 300, 1000, 3000, 10_000];

/**
 * The finds as lines in `box`, lined up on the day of the star: days across, and up, how many times
 * the stars the repo had that day, on a log scale from `lowest`. The page and the share picture both draw from this.
 */
export function drawCurves(finds: Find[], box: Box, lowest = 0.25) {
  const lastDay = Math.max(14, ...finds.map((find) => find.points.at(-1)?.[0] ?? 0));
  const most = Math.max(3, ...finds.map((find) => find.now / find.then));
  const x = (day: number) => box.left + ((day + DAYS_BEFORE) / (lastDay + DAYS_BEFORE)) * (box.right - box.left);
  const y = (times: number) => box.bottom - (Math.log(times / lowest) / Math.log(most / lowest)) * (box.bottom - box.top);
  const line = (points: [number, number][]) => points.map(([day, times]) => `${x(day).toFixed(1)},${y(times).toFixed(1)}`).join(" ");
  const curves = finds.map((find): Curve => {
    const times = find.points.map(([day, stars]): [number, number] => [day, stars / find.then]);
    const after: [number, number][] = [[0, 1], ...times.filter(([day]) => day > 0)];
    const [day, height] = after.at(-1)!;
    return { find, before: line([...times.filter(([d, height]) => d < 0 && height >= lowest), [0, 1]]), after: line(after), end: { x: x(day), y: y(height) } };
  });
  const months = [1, 2, 3, 4, 6, 8, 10, 12].filter((month) => month * 30 <= lastDay);
  return { x, y, curves, ticks: TICKS.filter((tick) => tick <= most), months };
}
