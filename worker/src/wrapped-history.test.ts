import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { History } from "../../server/wrapped-deck.ts";
import { pagesFor, readHistories, type HistoryStore } from "./wrapped-history.ts";

// Star history for the Wrapped deck, with GitHub faked at the network. Repos are invented.

const NOW = Date.UTC(2026, 11, 2);
const WEEK = 7 * 86_400;
// The week NOW falls in starts Sunday, Nov 29.
const THIS_WEEK = Date.UTC(2026, 10, 29) / 1000;
const week = (back: number) => ({ week: THIS_WEEK - back * WEEK, total: 7, days: [1, 1, 1, 1, 1, 1, 1] });

let asked: string[];
beforeEach(() => {
  asked = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    asked.push(`${url.pathname.split("/").slice(2, 4).join("/")}${url.search}`);
    const page = Number(url.searchParams.get("page") ?? 1);
    // A repo with 45 weeks of stars: a full first page and a short second one.
    const backs = Array.from({ length: 45 }, (_, i) => i).slice((page - 1) * 30, page * 30);
    return Response.json(backs.map(week));
  });
});
afterEach(() => vi.unstubAllGlobals());

const memoryStore = (rows: { name: string; history: History; readAt: number }[] = []): HistoryStore & { rows: typeof rows } => ({
  rows,
  read: async (names) => rows.filter((row) => names.map((n) => n.toLowerCase()).includes(row.name)),
  keep: async (fresh, readAt) => {
    for (const { name, history } of fresh) rows.push({ name: name.toLowerCase(), history, readAt });
  },
});

describe("readHistories", () => {
  test("reads a second page for a star older than the first page's 30 weeks", async () => {
    expect(pagesFor(NOW - 10 * WEEK * 1000, NOW)).toBe(1);
    expect(pagesFor(Date.UTC(2026, 1, 1), NOW)).toBe(2);
    const map = await readHistories("t", [{ name: "a/old", at: Date.UTC(2026, 1, 1), stars: 400 }, { name: "b/new", at: NOW - 86_400_000, stars: 300 }], NOW, 10);
    expect(asked).toEqual(["b/new", "a/old", "a/old?page=2"]);
    // The short second page reaches the first star: the weeks hold every star.
    expect(map.get("a/old")).toMatchObject({ total: 400, from: 0 });
    expect(map.get("a/old")!.weeks).toHaveLength(45);
    expect(map.get("b/new")).toMatchObject({ from: (THIS_WEEK - 29 * WEEK) * 1000 });
  });

  test("uses a kept history that reaches back to the star, and keeps what it reads", async () => {
    const kept: History = { weeks: [week(0)], total: 99, from: 0 };
    const store = memoryStore([{ name: "a/kept", history: kept, readAt: NOW - 86_400_000 }]);
    const map = await readHistories("t", [{ name: "A/Kept", at: Date.UTC(2026, 1, 1), stars: 120 }, { name: "b/new", at: NOW, stars: 5 }], NOW, 10, store);
    expect(asked).toEqual(["b/new"]);
    expect(map.get("A/Kept")).toBe(kept);
    expect(store.rows.map((row) => row.name)).toEqual(["a/kept", "b/new"]);
  });

  test("reads only what the subrequest room allows, one-page reads first, then most wanted first", async () => {
    const targets = [
      { name: "a/old", at: Date.UTC(2026, 1, 1), stars: 1 },
      { name: "b/old", at: Date.UTC(2026, 1, 1), stars: 1 },
      { name: "c/new", at: NOW, stars: 1 },
    ];
    const map = await readHistories("t", targets, NOW, 3);
    expect([...map.keys()].sort()).toEqual(["a/old", "c/new"]);
    expect(asked[0]).toBe("c/new");
  });
});
