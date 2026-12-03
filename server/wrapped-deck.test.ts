import { describe, expect, test } from "vitest";
import { deckData, historyTargets, type HistoryWeek } from "./wrapped-deck.ts";
import type { StarEdge } from "./wrapped.ts";

// Invented repos; history in GitHub's weekly shape.
const NOW = Date.UTC(2026, 11, 2);
const WEEK0 = Date.UTC(2026, 5, 7) / 1000;

const edge = (name: string, starredAt: string, stars: number, createdAt = "2026-05-01T00:00:00Z"): StarEdge => ({
  starredAt,
  node: { nameWithOwner: name, stargazerCount: stars, createdAt, pushedAt: null, isArchived: false, primaryLanguage: null, owner: { login: name.split("/")[0], avatarUrl: `https://a.example/${name}` } },
});
// `perDay` stars every day for `weeks` weeks from WEEK0.
const flat = (weeks: number, perDay: number): HistoryWeek[] => Array.from({ length: weeks }, (_, i) => ({ week: WEEK0 + i * 7 * 86_400, total: perDay * 7, days: Array(7).fill(perDay) }));

describe("deckData", () => {
  test("counts the stars a repo had when starred from history, and names picks that passed 10k", () => {
    // a/up: 20 weeks x 7 days x 100 = 14,000 stars in the window.
    const edges = [edge("a/up", "2026-06-14T12:00:00Z", 20_000), edge("b/up", "2026-06-14T12:00:00Z", 15_000), edge("me/mine", "2026-06-14T12:00:00Z", 90_000)];
    const histories = new Map([
      ["a/up", flat(20, 100)],
      ["b/up", flat(20, 70)],
    ]);
    const deck = deckData(edges, "me", histories, NOW);
    // a/up: 20,000 - 14,000 + 8 days (June 7 to 14) x 100 = 6,800 then.
    expect(deck.taste).toMatchObject({ passed: 2 });
    expect(deck.taste!.bars[0]).toMatchObject({ name: "a/up", then: 6800, now: 20_000 });
    expect(deck.owners.map((o) => o.login)).toEqual(["a", "b"]);
  });

  test("leaves out a star before the history window, and falls back to an early find", () => {
    const edges = [edge("a/old", "2026-01-02T00:00:00Z", 50_000, "2025-12-20T00:00:00Z")];
    const deck = deckData(edges, "me", new Map([["a/old", flat(20, 10)]]), NOW);
    expect(deck.taste).toBeNull();
    expect(deck.called).toEqual({ kind: "day", fullName: "a/old", days: 13, now: 50_000 });
  });

  test("reads history only for the biggest picks that aren't the user's own", () => {
    expect(historyTargets([edge("me/x", "2026-02-01T00:00:00Z", 9), edge("a/y", "2026-02-01T00:00:00Z", 5)], "Me")).toEqual(["a/y"]);
  });
});
