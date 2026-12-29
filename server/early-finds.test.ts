import { describe, expect, it } from "vitest";
import { drawCurves, earlyFinds, isEarly, share, unreadFinds } from "./early-finds.ts";
import type { Position } from "./wrapped-deck.ts";

const DAY = 86_400_000;
const STARRED = Date.UTC(2026, 3, 12, 15, 30);
const STAR_DAY = Date.UTC(2026, 3, 12);

/** A repo starred on 12 April 2026 that gained `perDay` stars on each of `length` days, the first `from` days from the star. */
function position(change: Partial<Position> & { name?: string; ageInDays?: number; from?: number; length?: number; perDay?: number }): Position {
  const { name = "greendale/paintball", ageInDays = 90, from = -10, length = 41, perDay = 100, ...rest } = change;
  const node = { nameWithOwner: name, stargazerCount: 0, createdAt: new Date(STARRED - ageInDays * DAY).toISOString(), pushedAt: null, isArchived: false, primaryLanguage: null };
  return { edge: { starredAt: new Date(STARRED).toISOString(), node }, at: STARRED, then: 1100, before: 1000, now: 4100, launch: false, base: 0, days: Array.from({ length }, (_, i): [number, number] => [STAR_DAY + (from + i) * DAY, perDay]), ...rest };
}
const names = (positions: Position[]) => earlyFinds(positions, STAR_DAY + 400 * DAY).map((find) => find.fullName);

describe("early finds", () => {
  it("puts the repo someone was earliest to first", () => {
    expect(names([position({ name: "a/half", then: 2050 }), position({ name: "b/first", then: 41 }), position({ name: "c/late", then: 4000 })])).toEqual(["b/first", "a/half", "c/late"]);
  });

  it.each([
    ["under 1,000 stars today", { now: 999 }],
    ["starred on its launch day", { launch: true }],
    ["already 182 days old when starred", { ageInDays: 182 }],
  ])("leaves out a repo %s", (_, change) => {
    expect(names([position(change), position({ name: "kept/repo" })])).toEqual(["kept/repo"]);
  });

  it("keeps a repo at the edge of each limit", () => {
    expect(names([position({ now: 1000, then: 10, ageInDays: 181 })])).toEqual(["greendale/paintball"]);
  });

  it("counts the curve's days from the star, on top of the stars it had before", () => {
    const [find] = earlyFinds([position({ base: 500, from: -1, length: 3, perDay: 10 })], STAR_DAY + 400 * DAY);
    expect(find.points).toEqual([[-1, 510], [0, 520], [1, 530]]);
  });

  it("drops the days before the last 60, days still to come, and days with no stars", () => {
    const [find] = earlyFinds([position({ from: -90, length: 200, perDay: 1 })], STAR_DAY + 5 * DAY);
    expect(find.points[0]).toEqual([-60, 31]);
    expect(find.points.at(-1)).toEqual([5, 96]);
    expect(earlyFinds([position({ perDay: 0 })], STAR_DAY)[0].points).toEqual([]);
  });

  it("thins a long curve but keeps its ends and the day of the star", () => {
    const [find] = earlyFinds([position({ from: -60, length: 300 })], STAR_DAY + 400 * DAY);
    expect(find.points.length).toBeLessThanOrEqual(49);
    expect([find.points[0][0], find.points.at(-1)?.[0]]).toEqual([-60, 239]);
    expect(find.points).toContainEqual([0, 6100]);
  });
});

it("is early only ahead of more than half the crowd", () => {
  const find = { fullName: "a/b", at: 0, points: [] as [number, number][] };
  expect(share({ then: 83, now: 8300 })).toBe(0.99);
  expect(isEarly({ ...find, then: 499, now: 1000 })).toBe(true);
  expect(isEarly({ ...find, then: 500, now: 1000 })).toBe(false);
});

it("counts the young repos whose history wasn't read, and no others", () => {
  const edges = [
    position({ name: "a/unread" }), position({ name: "b/read" }), position({ name: "c/old", ageInDays: 400 }), position({ name: "me/own" }), position({ name: "d/small" }),
  ].map(({ edge }) => ({ ...edge, node: { ...edge.node, stargazerCount: edge.node.nameWithOwner === "d/small" ? 999 : 1000 } }));
  expect(unreadFinds(edges, "Me", new Map([["b/read", { weeks: [], total: 0, from: 0 }]]))).toBe(1);
});

describe("the drawing", () => {
  const box = { left: 0, top: 0, right: 740, bottom: 400 };
  const find = { fullName: "a/b", at: 0, then: 100, now: 6400, points: [[-60, 25], [0, 100], [680, 6400]] as [number, number][] };

  it("puts the day of the star at the same place for every find, at 1×", () => {
    const late = { ...find, fullName: "c/d", then: 50, now: 100, points: [[-10, 40], [0, 50], [340, 100]] as [number, number][] };
    const { curves, x, y } = drawCurves([find, late], box);
    expect([x(0), y(1)]).toEqual([60, 300]);
    expect(curves.map((curve) => [curve.before.split(" ").at(-1), curve.after.split(" ")[0]])).toEqual([["60.0,300.0", "60.0,300.0"], ["60.0,300.0", "60.0,300.0"]]);
  });

  it("runs from the first day to the last inside the box, on a log scale", () => {
    const [curve] = drawCurves([find], box).curves;
    expect(curve.before).toBe("0.0,400.0 60.0,300.0");
    expect(curve.after).toBe("60.0,300.0 740.0,0.0");
    expect(curve.end).toEqual({ x: 740, y: 0 });
  });

  it("starts a line where it enters the box", () => {
    const [curve] = drawCurves([{ ...find, points: [[-60, 24], [-30, 25], ...find.points.slice(1)] }], box).curves;
    expect(curve.before).toBe("30.0,400.0 60.0,300.0");
  });

  it("draws a find starred today, with no days after it", () => {
    const [curve] = drawCurves([{ ...find, now: 100, points: [] }], box).curves;
    expect(curve.before).toBe(curve.after);
  });
});
