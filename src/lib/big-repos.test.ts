import { describe, expect, it } from "vitest";
import { bigStory, oldestGoing, placeLabels } from "./big-repos";
import { named, YOU, type TasteRepo } from "./taste";

// Regressions guarded: "Big doesn't mean safe" over stars where nothing big is dead, and names
// printed on top of each other.

const NOW = Date.parse("2026-12-29T00:00:00Z");
const repo = (name: string, stars: number, daysQuiet: number, facts: Partial<TasteRepo> = {}): TasteRepo => ({
  id: name, full_name: `greendale/${name}`, language: null, stars, topics: null, starred_at: "2024-01-01T00:00:00Z", is_archived: false, pushed_at: new Date(NOW - daysQuiet * 86_400_000).toISOString(), ...facts,
});
const DEAD = { is_archived: true };
const tell = (repos: TasteRepo[], voice = YOU) => {
  const { kind, title, lead, line, named: names } = bigStory(repos, { voice, now: NOW, more: false })!;
  return { kind, title, says: `${lead?.full_name ?? ""}${line}`, names: names.map((r) => r.id) };
};

describe("the story of the big repos", () => {
  const alive = repo("alive", 90_000, 1);

  it("is about the biggest dead one when a big repo died", () => {
    expect(tell([alive, repo("autogen", 62_039, 100, DEAD), repo("tabby", 33_000, 100, DEAD), repo("tiny", 40, 9, DEAD), repo("book", 270_000, 900)])).toEqual({
      kind: "dead", title: "Big doesn't mean safe", says: "greendale/autogen has 62,039 stars and is dead. 1 more of the 4 you starred with over 10,000 stars is dead too.", names: ["autogen", "tabby", "book"],
    });
  });

  it("is about the quiet one when none died", () => {
    expect(tell([alive, repo("book", 270_000, 900), repo("tiny", 40, 9, DEAD)])).toEqual({ kind: "quiet", title: "Big can still go quiet", says: "greendale/book has 270,000 stars and no update in 2 years.", names: ["book"] });
  });

  it("says so when everything big is alive", () => {
    expect(tell([alive, repo("other", 20_000, 30), repo("tiny", 40, 900)], named("britta"))).toMatchObject({ kind: "alive", title: "Nothing big britta starred is dead", says: "All 2 repos with over 10,000 stars had an update in the last six months." });
  });

  it("lowers the bar for someone with no repo that big, and calls none big when none is", () => {
    expect(tell([repo("mid", 4_000, 10, DEAD)]).says).toBe("greendale/mid has 4,000 stars and is dead.");
    expect(tell([repo("small", 340, 10, DEAD)])).toMatchObject({ kind: "small", title: "You starred the small ones", says: "greendale/small is the biggest, with 340 stars." });
    expect(bigStory([], { voice: YOU, now: NOW, more: false })).toBeNull();
  });
});

it("finds the oldest stars still going, leaving out the dead and the quiet", () => {
  const at = (day: string) => ({ starred_at: `${day}T00:00:00Z` });
  const repos = [repo("third", 1, 2, at("2023-01-01")), repo("dead", 1, 2, { ...at("2019-01-01"), ...DEAD }), repo("quiet", 1, 90, at("2019-02-01")), repo("first", 1, 2, at("2020-01-01")), repo("second", 1, 20, at("2021-01-01")), repo("fourth", 1, 2, at("2024-01-01"))];
  expect(oldestGoing(repos, NOW).map((r) => r.id)).toEqual(["first", "second", "third"]);
});

describe("names in the picture", () => {
  const bounds = { width: 400, height: 200 };
  const sides = (marks: { x: number; y: number; text?: string }[]) => placeLabels(marks.map((mark, i) => ({ id: `${i}`, text: "openscreen", ...mark })), bounds).map(({ id, anchor }) => [id, anchor]);

  it("stand to the right, and to the left at the right edge", () => {
    expect(sides([{ x: 50, y: 100 }, { x: 390, y: 40 }])).toEqual([["0", "start"], ["1", "end"]]);
  });

  it("move aside for a name already there, and are dropped where nothing fits", () => {
    expect(sides([{ x: 200, y: 100 }, { x: 230, y: 116 }])).toEqual([["0", "start"], ["1", "middle"]]);
    expect(sides([{ x: 200, y: 100, text: "a-name-far-too-long-for-any-side-of-a-picture-this-narrow" }])).toEqual([]);
  });
});
