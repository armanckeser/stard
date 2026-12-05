import { describe, expect, test } from "vitest";
import { deckData, historyTargets, type History, type HistoryWeek } from "./wrapped-deck.ts";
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
// Read when the repo had `total` stars, holding every star since WEEK0.
const read = (weeks: HistoryWeek[], total: number, from = WEEK0 * 1000): History => ({ weeks, total, from });

describe("deckData", () => {
  test("counts the stars a repo had when starred from history, and names picks that passed 10k", () => {
    // a/up: 20 weeks x 7 days x 100 = 14,000 stars in the window.
    const edges = [edge("a/up", "2026-06-14T12:00:00Z", 20_000), edge("b/up", "2026-06-14T12:00:00Z", 15_000), edge("me/mine", "2026-06-14T12:00:00Z", 90_000)];
    const histories = new Map([
      ["a/up", read(flat(20, 100), 20_000)],
      ["b/up", read(flat(20, 70), 15_000)],
    ]);
    const deck = deckData(edges, "me", histories, NOW);
    // a/up: 20,000 - 14,000 + 8 days (June 7 to 14) x 100 = 6,800 then.
    expect(deck.taste).toMatchObject({ passed: 2 });
    expect(deck.taste!.bars[0]).toMatchObject({ name: "a/up", then: 6800, now: 20_000 });
    expect(deck.owners.map((o) => o.login)).toEqual(["a", "b"]);
  });

  test("leaves out a star before the history window, and falls back to an early find", () => {
    const edges = [edge("a/old", "2026-01-02T00:00:00Z", 50_000, "2025-12-20T00:00:00Z")];
    const deck = deckData(edges, "me", new Map([["a/old", read(flat(20, 10), 50_000)]]), NOW);
    expect(deck.taste).toBeNull();
    expect(deck.called).toEqual({ kind: "day", fullName: "a/old", days: 13, now: 50_000 });
  });

  test("calls the pick the user was earliest on, not the most-starred one", () => {
    // big/late: 20,000 - 14,000 + 100 x 63 days + 100 on the star's own day = 12,400, ahead of 38%.
    // small/early: 2,000 - 1,960 + 14 x 2 days + 14 on the star's own day = 82, ahead of 95.9%.
    const edges = [edge("big/late", "2026-08-09T12:00:00Z", 20_000), edge("small/early", "2026-06-09T12:00:00Z", 2000)];
    const deck = deckData(edges, "me", new Map([["big/late", read(flat(20, 100), 20_000)], ["small/early", read(flat(20, 14), 2000)]]), NOW);
    expect(deck.called).toMatchObject({ kind: "curve", fullName: "small/early", then: 82, now: 2000 });
  });

  test("leaves out a star on a day with no stars before it, a launch day", () => {
    // Nothing before WEEK0 and the star lands on its first day: launch day, though ahead of 99%.
    const launch = edge("lab/launch", "2026-06-07T18:00:00Z", 30_000);
    // a/later: 20,000 - 19,600 + 140 x 2 days = 680, ahead of 96.6%.
    const later = edge("a/later", "2026-06-08T12:00:00Z", 20_000);
    const deck = deckData([launch, later], "me", new Map([["lab/launch", read(flat(20, 214), 29_960, 0)], ["a/later", read(flat(20, 140), 20_000)]]), NOW);
    expect(deck.called).toMatchObject({ fullName: "a/later" });
  });

  test("leaves out a star older than the weeks read, and counts one inside a second page", () => {
    const edges = [edge("a/old", "2026-02-01T12:00:00Z", 50_000, "2026-01-05T00:00:00Z")];
    const twoPages: HistoryWeek[] = Array.from({ length: 50 }, (_, i) => ({ week: Date.UTC(2026, 0, 4) / 1000 + i * 7 * 86_400, total: 700, days: Array(7).fill(100) }));
    const onePage = read(twoPages.slice(20), 50_000);
    expect(deckData(edges, "me", new Map([["a/old", onePage]]), NOW).called).toMatchObject({ kind: "day" });
    // 50,000 - 35,000 + 4 weeks (Jan 4 to 31) and Feb 1 = 17,900.
    expect(deckData(edges, "me", new Map([["a/old", read(twoPages, 50_000, Date.UTC(2026, 0, 4))]]), NOW).taste!.bars[0]).toMatchObject({ then: 17_900 });
  });

  test("reads history for early candidates first, then the biggest picks, never the user's own", () => {
    const targets = historyTargets(
      [
        edge("me/x", "2026-02-01T00:00:00Z", 9000, "2026-01-30T00:00:00Z"),
        edge("a/huge", "2026-02-01T00:00:00Z", 90_000, "2020-01-01T00:00:00Z"),
        edge("b/young", "2026-02-01T00:00:00Z", 1500, "2026-01-25T00:00:00Z"),
        edge("e/older", "2026-06-01T00:00:00Z", 1200, "2026-04-01T00:00:00Z"),
        edge("c/launch", "2026-02-01T05:00:00Z", 5000, "2026-02-01T00:00:00Z"),
        edge("d/tiny", "2026-02-01T00:00:00Z", 50, "2026-01-31T00:00:00Z"),
      ],
      "Me",
      NOW,
    );
    // b/young was 7 of its 311 days old when starred, e/older 61 of 245, a/huge 6 of 7 years.
    expect(targets.map((t) => t.name)).toEqual(["b/young", "e/older", "a/huge", "c/launch", "d/tiny"]);
    expect(targets[0]).toEqual({ name: "b/young", at: Date.UTC(2026, 1, 1), stars: 1500 });
  });
});
