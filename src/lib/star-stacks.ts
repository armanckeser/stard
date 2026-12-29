import type { TasteRepo } from "./taste";

// Where each star's dot goes: a column a month, stacked from the bottom, or a column a quarter when
// months would be too thin. A month with hundreds of stars gets several dots across, so the picture
// keeps its height whatever the number of stars.

const WIDEST_COLUMN = 64;
const THINNEST_MONTH = 9;
const BIGGEST_PITCH = 14;
const YEAR_LABEL = 40;

export type Stacks<T> = {
  unit: "month" | "quarter";
  dots: { repo: T; x: number; y: number }[];
  radius: number;
  width: number;
  height: number;
  years: { year: number; x: number }[];
};

const monthOf = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;

/** `rank` orders the dots inside a column; repos with no star date are left out. */
export function stackStars<T extends Pick<TasteRepo, "starred_at">>(repos: T[], { width, tallest, now, rank }: { width: number; tallest: number; now: number; rank: (repo: T) => number }): Stacks<T> {
  const dated = repos.filter((repo) => repo.starred_at).sort((a, b) => rank(a) - rank(b) || a.starred_at!.localeCompare(b.starred_at!));
  if (dated.length === 0) return { unit: "month", dots: [], radius: 0, width: 0, height: 0, years: [] };
  const firstMonth = Math.min(...dated.map((repo) => monthOf(repo.starred_at!)));
  const lastMonth = Math.max(monthOf(new Date(now).toISOString()), ...dated.map((repo) => monthOf(repo.starred_at!)));
  const size = width / (lastMonth - firstMonth + 1) >= THINNEST_MONTH ? 1 : 3;
  const first = Math.floor(firstMonth / size);
  const columns = Math.floor(lastMonth / size) - first + 1;
  const step = Math.min(WIDEST_COLUMN, width / columns);

  const stacks = new Map<number, T[]>();
  for (const repo of dated) {
    const column = Math.floor(monthOf(repo.starred_at!) / size) - first;
    const stack = stacks.get(column);
    if (stack) stack.push(repo);
    else stacks.set(column, [repo]);
  }
  const most = Math.max(...[...stacks.values()].map((stack) => stack.length));

  // As many dots across as leave them largest: one, until the fullest column would stand too tall.
  let [across, pitch] = [1, 0];
  for (let wide = 1; wide <= Math.max(1, step); wide += 1) {
    const fits = Math.min(BIGGEST_PITCH, step / wide, tallest / Math.ceil(most / wide));
    if (fits > pitch) [across, pitch] = [wide, fits];
  }
  const height = Math.ceil(most / across) * pitch;
  const dots = [...stacks].sort(([a], [b]) => a - b).flatMap(([column, stack]) =>
    stack.map((repo, i) => ({
      repo,
      x: (column + 0.5) * step + ((i % across) - (across - 1) / 2) * pitch,
      y: height - (Math.floor(i / across) + 0.5) * pitch,
    })),
  );

  const perYear = 12 / size;
  const every = Math.ceil(YEAR_LABEL / (perYear * step));
  const [firstYear, lastYear] = [Math.floor(firstMonth / 12), Math.floor(lastMonth / 12)];
  const starts = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i).map((year) => ({ year, x: Math.max(0, year * perYear - first) * step }));
  // The first year is often a few weeks long, too short for its label before the next one's.
  const years = starts.filter(({ year, x }, i) => (lastYear - year) % every === 0 && (starts[i + every] === undefined || starts[i + every].x - x >= YEAR_LABEL));
  return { unit: size === 1 ? "month" : "quarter", dots, radius: pitch * 0.42, width: columns * step, height, years };
}
