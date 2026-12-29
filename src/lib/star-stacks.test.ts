import { expect, it } from "vitest";
import { stackStars } from "./star-stacks";

// Regressions guarded: a picture thousands of pixels tall for someone who stars hundreds of repos a
// month, and dots that spill out of a phone's screen.

const NOW = Date.parse("2026-12-15T00:00:00Z");
const star = (starred_at: string | null, order = 0) => ({ starred_at, order });
const lay = (repos: ReturnType<typeof star>[], width = 600) => stackStars(repos, { width, tallest: 320, now: NOW, rank: (repo) => repo.order });

it("gives each month a column, stacks a month's stars in the order asked for, and runs to this month", () => {
  const { unit, dots, width, height } = lay([star("2026-10-02T00:00:00Z", 1), star("2026-10-20T00:00:00Z", 0), star("2026-12-01T00:00:00Z")]);
  expect(unit).toBe("month");
  // Three months, 64 wide each at most; dots 14 apart.
  expect([width, height]).toEqual([192, 28]);
  expect(dots.map(({ repo, x, y }) => [repo.starred_at!.slice(0, 10), x, y])).toEqual([["2026-10-20", 32, 21], ["2026-10-02", 32, 7], ["2026-12-01", 160, 21]]);
});

it("turns to quarters when months would be too thin", () => {
  const repos = [star("2021-01-05T00:00:00Z"), star("2021-03-05T00:00:00Z"), star("2026-12-01T00:00:00Z")];
  expect(lay(repos, 900).unit).toBe("month");
  const phone = lay(repos, 340);
  expect(phone.unit).toBe("quarter");
  expect(phone.dots[0].x).toBe(phone.dots[1].x);
  expect(phone.years.map(({ year }) => year)).toEqual([2021, 2022, 2023, 2024, 2025, 2026]);
});

it.each([340, 900])("keeps 6,000 stars inside its %i by 320 frame, none on top of another", (width) => {
  const repos = Array.from({ length: 6000 }, (_, i) => star(new Date(Date.UTC(2016 + (i % 11), i % 12, 1 + (i % 27))).toISOString()));
  const { dots, radius, height } = lay(repos, width);
  expect(dots).toHaveLength(6000);
  expect(height).toBeLessThanOrEqual(320);
  expect(Math.min(...dots.map((dot) => dot.x)) - radius).toBeGreaterThanOrEqual(0);
  expect(Math.max(...dots.map((dot) => dot.x)) + radius).toBeLessThanOrEqual(width);
  expect(new Set(dots.map(({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`)).size).toBe(6000);
});

it("puts a month of 100 stars several across instead of shrinking the dots to a thread", () => {
  const { dots, radius } = lay(Array.from({ length: 100 }, () => star("2026-12-01T00:00:00Z")));
  // Four across and 25 high, 12.8 apart.
  expect(new Set(dots.map(({ x }) => x)).size).toBe(4);
  expect(radius).toBeCloseTo(5.376);
});

it("leaves out repos with no star date, and draws nothing for none", () => {
  expect(lay([star(null)])).toMatchObject({ dots: [], width: 0, height: 0 });
});
