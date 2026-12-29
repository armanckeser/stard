import { describe, expect, test } from "vitest";
import type { Position } from "./wrapped-deck.ts";
import { starStories, storyAbout, storyCandidates, type StoryInput } from "./wrapped-stories.ts";
import { wrappedStats, type StarEdge } from "./wrapped.ts";

// Invented accounts and repos.
const NOW = Date.UTC(2026, 11, 2);

const edge = (name: string, starredAt: string, extra: Partial<StarEdge["node"]> = {}): StarEdge => ({
  starredAt,
  node: { nameWithOwner: name, description: null, stargazerCount: 500, createdAt: "2024-01-01T00:00:00Z", pushedAt: "2026-11-30T00:00:00Z", isArchived: false, primaryLanguage: { name: "Go", color: null }, ...extra },
});
const at = (month: number, day: number) => new Date(Date.UTC(2026, month, day, 12)).toISOString();
const position = (e: StarEdge, then: number, before = then - 1): Position => ({ edge: e, at: Date.parse(e.starredAt), then, before, now: e.node.stargazerCount, launch: before === 0, days: [], base: 0 });
const input = (edges: StarEdge[], extra: Partial<StoryInput> = {}): StoryInput => ({ edges, login: "me", positions: [], own: [], stats: wrappedStats(edges, NOW, false, 2026, "me"), now: NOW, ...extra });
const ids = (i: StoryInput) => storyCandidates(i).map((c) => c.id);

// Two stars a month on different owners' repos: nothing unusual to tell.
const plain = Array.from({ length: 24 }, (_, i) => edge(`owner${i}/repo${i}`, at(Math.floor(i / 2), 3 + (i % 2) * 10)));

describe("star stories", () => {
  test("tell nothing about a plain year", () => {
    expect(starStories(input(plain))).toEqual([]);
  });

  test("contrast an early star on a now-big repo with a late star on a giant, and say how many came after", () => {
    const early = edge("small/early", at(2, 1), { stargazerCount: 40_000 });
    const late = edge("giant/late", at(3, 1), { stargazerCount: 250_000 });
    const told = storyCandidates(input([...plain, early, late], { positions: [position(early, 120), position(late, 190_001, 190_000)] })).map((c) => c.text);
    expect(told).toContain("You starred small/early at 120 stars and giant/late after 190,000 other people.");
    expect(told).toContain("39,880 people starred small/early after you.");
  });

  test("tell how many starred after, when no giant came late", () => {
    const early = edge("small/early", at(2, 1), { stargazerCount: 40_000 });
    const [story] = starStories(input([...plain, early], { positions: [position(early, 120)] }));
    expect(story.text).toBe("39,880 people starred small/early after you.");
  });

  test("leave out a launch-day star from early picks", () => {
    const launch = edge("lab/launch", at(2, 1), { stargazerCount: 40_000 });
    expect(ids(input([...plain, launch], { positions: [position(launch, 300, 0)] }))).not.toContain("after");
  });

  test("tell a shift between the halves of the year, with enough stars on both sides", () => {
    const first = Array.from({ length: 16 }, (_, i) => edge(`a${i}/web${i}`, at(i % 6, 2), { primaryLanguage: { name: "TypeScript", color: null } }));
    const second = Array.from({ length: 16 }, (_, i) => edge(`b${i}/cli${i}`, at(6 + (i % 6), 2), { primaryLanguage: { name: i < 12 ? "Rust" : "TypeScript", color: null } }));
    const story = storyCandidates(input([...first, ...second])).find((c) => c.id === "shift");
    expect(story?.text).toBe("TypeScript went from 100% of your stars in January to June to 25% in July to December.");
    expect(ids(input([...first.slice(0, 14), ...second]))).not.toContain("shift");
  });

  test("tell what drove the busiest month only when a word ties enough of the stars together", () => {
    const march = Array.from({ length: 10 }, (_, i) => edge(`m${i}/thing${i}`, at(2, 1 + i), { description: i < 6 ? "A terminal for agents" : null }));
    const story = storyCandidates(input([...plain, ...march])).find((c) => c.id === "busiest");
    expect(story?.text).toBe("March was your busiest month with 12 stars, and 6 of them mention “agents”.");
    const loose = march.map((e, i) => edge(e.node.nameWithOwner, e.starredAt, { description: i < 3 ? "A terminal for agents" : null }));
    expect(ids(input([...plain, ...loose]))).not.toContain("busiest");
  });

  test("tell the stars on a theme in the days before the user made a repo of the same theme", () => {
    const stars = Array.from({ length: 4 }, (_, i) => edge(`x${i}/kanban-${i}`, at(4, 1 + i), { description: "Kanban board" }));
    const own = [{ nameWithOwner: "me/board", createdAt: at(5, 1), description: "A kanban board" }];
    const story = storyCandidates(input([...plain, ...stars], { own })).find((c) => c.id === "lead");
    expect(story?.text).toBe("In the 60 days before you made me/board, you starred 4 repos that mention “board”.");
    expect(ids(input([...plain, ...stars], { own: [{ nameWithOwner: "me/chess", createdAt: at(5, 1), description: "A chess engine" }] }))).not.toContain("lead");
  });

  test("tell a streak of days and an owner starred again and again", () => {
    const streak = Array.from({ length: 9 }, (_, i) => edge(`same/r${i}`, at(8, 1 + i)));
    const stories = starStories(input([...plain, ...streak]));
    expect(stories.map((s) => s.id)).toEqual(["streak", "owner"]);
    expect(stories[0].text).toBe("You starred something 9 days in a row, from September 1 to September 9.");
  });

  test("leave out a repo already told in a better story", () => {
    const early = edge("small/early", at(2, 1), { stargazerCount: 40_000 });
    const late = edge("giant/late", at(3, 1), { stargazerCount: 250_000 });
    const told = starStories(input([...plain, early, late], { positions: [position(early, 120), position(late, 190_001, 190_000)] })).map((s) => s.id);
    expect(told.filter((id) => id === "contrast" || id === "after")).toHaveLength(1);
  });
});

// Regression guarded: someone's year read by a friend, telling the friend what "you" starred.
test.each([
  ["You starred small/early at 120 stars and giant/late after 190,000 other people.", "troy starred small/early at 120 stars and giant/late after 190,000 other people."],
  ["39,880 people starred small/early after you.", "39,880 people starred small/early after troy."],
  ["March was your busiest month with 12 stars, and 6 of them mention “agents”.", "March was troy's busiest month with 12 stars, and 6 of them mention “agents”."],
  ["In the 60 days before you made me/board, you starred 4 repos that mention “board”.", "In the 60 days before troy made me/board, troy starred 4 repos that mention “board”."],
  ["Your oldest pick of the year, you-dont-need/You-Dont-Need-JavaScript, dates from 2016.", "troy's oldest pick of the year, you-dont-need/You-Dont-Need-JavaScript, dates from 2016."],
])("a story is told by name to anyone else: %s", (text, told) => {
  expect(storyAbout(text, "troy")).toBe(told);
});
