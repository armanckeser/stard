import { deriveRows, readAddress } from "@armanckeser/dataview";
import { describe, expect, it } from "vitest";
import { archivedOf, repoView, withArchived } from "@/components/repo-table/fields";
import type { Repo, StarList } from "./collections";
import { byLanguage, byLife, byList, languageStory, lengthOf, lifeStory, lifeWords, listStory, ME, named, plain, YOU, type Grouping, type Reading } from "./taste";

// Regressions guarded: a headline that claims a change the stars don't show (the page is made to be
// shared under someone's name), and a count that differs from the rows its link opens.

const NOW = Date.parse("2026-12-29T00:00:00Z");
const daysAgo = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const reading = (facts: Partial<Reading> = {}): Reading => ({ voice: YOU, now: NOW, more: false, ...facts });

let made = 0;
function repo(facts: Partial<Repo> = {}): Repo {
  made += 1;
  return {
    id: `r${made}`, github_id: made, node_id: null, name: `r${made}`, full_name: `greendale/r${made}`, owner: "greendale", description: null, url: "", homepage: null, language: null, stars: 1, forks: 0, topics: null,
    starred_at: "2026-03-01T00:00:00Z", notes: null, usefulness_rating: null, imported_at: "", health_score: null, health_data: null, health_refreshed_at: null, is_archived: false, pushed_at: daysAgo(3), created_at: null, ...facts,
  };
}
const many = (count: number, facts: Partial<Repo> = {}) => Array.from({ length: count }, () => repo(facts));
const inYear = (year: number, languages: Record<string, number>) => Object.entries(languages).flatMap(([language, count]) => many(count, { language, starred_at: `${year}-06-01T00:00:00Z` }));
const headline = (repos: Repo[], facts?: Partial<Reading>) => plain(languageStory(repos, reading(facts)));

describe("the language headline", () => {
  const left = [...inYear(2025, { Python: 20, TypeScript: 12 }), ...inYear(2026, { Python: 8, TypeScript: 24 })];

  it("says someone left a language when it lost its lead and its share of the stars", () => {
    expect(headline(left)).toBe("In 2026 you left Python for TypeScript");
    expect(headline(left, { voice: named("abed") })).toBe("In 2026 abed left Python for TypeScript");
    expect(headline(left, { voice: ME })).toBe("In 2026 I left Python for TypeScript");
  });

  it("says only that one overtook the other when the old one is starred as much as before", () => {
    expect(headline([...inYear(2025, { Python: 14, TypeScript: 10, Go: 6 }), ...inYear(2026, { Python: 18, TypeScript: 24 })])).toBe("In 2026 TypeScript overtook Python in your stars");
  });

  it("claims no change on a lead of a repo or two", () => {
    expect(headline([...inYear(2025, { Python: 20, TypeScript: 12 }), ...inYear(2026, { Python: 15, TypeScript: 16 })])).toBe("Python leads your 63 stars");
  });

  it("says what stayed on top", () => {
    expect(headline([...inYear(2025, { Go: 20, Rust: 5 }), ...inYear(2026, { Go: 18, Rust: 9 })])).toBe("Go stayed your top language in 2026");
  });

  it("looks at last year while this one has few stars", () => {
    expect(headline([...inYear(2024, { Python: 20, TypeScript: 12 }), ...inYear(2025, { Python: 8, TypeScript: 24 }), ...inYear(2026, { Go: 3 })])).toBe("In 2025 you left Python for TypeScript");
  });

  it("does not compare with a year whose stars were only partly read", () => {
    expect(headline(left, { more: true })).toBe("TypeScript leads your 64 latest stars");
  });

  it("does not compare a single year with nothing", () => {
    expect(headline(inYear(2026, { Rust: 30, Go: 10 }))).toBe("Rust leads your 40 stars");
  });

  it.each([
    [many(12, { language: "Go" }), "Your first 12 stars, all Go"],
    [[...many(7, { language: "Go" }), ...many(3, { language: "Rust" })], "Your first 10 stars, mostly Go"],
    [[...many(3, { language: "Go" }), ...many(3, { language: "Rust" })], "Your first 6 stars, in 2 languages"],
    [many(1, { language: "Go" }), "Your first 1 star, all Go"],
    [many(4), "GitHub names no language for your 4 stars"],
    [[...many(20, { language: "Go" }), ...many(20, { language: "Rust" })], "Your 40 stars span 2 languages"],
  ])("says something true of a small or even set of stars (%#)", (repos, expected) => {
    expect(headline(repos)).toBe(expected);
  });
});

describe("the still alive headline", () => {
  const say = (repos: Repo[], facts?: Partial<Reading>) => plain(lifeStory(repos, reading(facts)));
  const [week, recent, quiet, dead] = [{ pushed_at: daysAgo(2) }, { pushed_at: daysAgo(60) }, { pushed_at: daysAgo(400) }, { is_archived: true }];

  it("counts this week's updates, or the last six months' when few shipped this week", () => {
    expect(say([...many(6, week), ...many(4, quiet)])).toBe("6 of your 10 stars shipped this week");
    expect(say([...many(1, week), ...many(6, recent), ...many(3, quiet)], { voice: named("troy") })).toBe("7 of troy's 10 stars shipped in the last six months");
  });

  it("says when most went quiet or died", () => {
    expect(say([...many(1, recent), ...many(6, quiet), ...many(3, dead)])).toBe("6 of your 10 stars have gone quiet");
    expect(say([...many(1, quiet), ...many(1, recent), ...many(8, dead)])).toBe("8 of your 10 stars are dead");
  });

  it("colors its number with a group that is in the picture", () => {
    const stale = [...many(6, recent), ...many(2, quiet)];
    const [number] = lifeStory(stale, reading());
    expect(byLife(stale, NOW).groups.map((group) => group.id)).toContain((number as { group: string }).group);
  });
});

describe("the Lists headline", () => {
  const lists = [{ id: "l1", name: "Paintball" }, { id: "l2", name: "Dioramas" }];
  const put = (list_id: string, repos: Repo[]) => repos.map(({ id }) => ({ list_id, repo_id: id }));

  it("names the biggest List, or says most stars are in none", () => {
    const repos = many(10);
    const sorted = byList(repos, lists, [...put("l1", repos.slice(0, 3)), ...put("l2", repos.slice(2, 8))])!;
    expect(plain(listStory(repos, sorted, reading()))).toBe("Dioramas is your biggest List, with 6 repos");
    expect(plain(listStory(repos, byList(repos, lists, put("l1", repos.slice(0, 1)))!, reading()))).toBe("9 of your 10 stars are in no List");
  });

  it("is not offered when no star is in a List", () => {
    expect(byList(many(3), lists, [{ list_id: "l1", repo_id: "someone-else" }])).toBeNull();
  });
});

describe("the groups", () => {
  it("open as many rows of the stars table as they count", () => {
    const repos = [
      ...many(3, { language: "Go" }), ...many(2, { language: "Rust", is_archived: true }), ...["C", "Lua", "Zig", "Nim", "D"].map((language) => repo({ language })), repo(),
      repo({ pushed_at: daysAgo(100) }), repo({ pushed_at: daysAgo(200) }), repo({ pushed_at: daysAgo(500) }), repo({ pushed_at: null }), repo({ pushed_at: daysAgo(900), is_archived: true }),
    ];
    const lists = ["a", "b", "c", "d", "e", "f"].map((id) => ({ id, name: `List ${id}` })) as StarList[];
    const items = lists.flatMap((list, i) => repos.slice(i, i + 3).map((starred) => ({ list_id: list.id, repo_id: starred.id })));
    const view = repoView({ lists, listIdsByRepo: new Map(repos.map((starred) => [starred.id, items.filter((item) => item.repo_id === starred.id).map((item) => item.list_id)])) });
    const rows = (search: Record<string, string>) => deriveRows(view, withArchived(repos, archivedOf(search.archived)), readAddress(view, search), NOW).rows.length;

    const links = [byLanguage(repos), byLife(repos, NOW), byList(repos, lists, items)!].flatMap((grouping: Grouping) => grouping.groups.flatMap((group) => group.links));
    expect(links.length).toBeGreaterThan(20);
    expect(links.map(({ label, search }) => [label, rows(search)])).toEqual(links.map(({ label, count }) => [label, count]));
  });

  it("put every repo in a group that has a color, a dead one in Dead too", () => {
    const [go, dead] = [repo({ language: "Go" }), repo({ language: "Go", is_archived: true })];
    const { groups, of } = byLanguage([go, dead]);
    expect(groups.map(({ id, count }) => [id, count])).toEqual([["Go", 2], ["dead", 1]]);
    expect([of(go), of(dead)]).toEqual([["Go"], ["Go", "dead"]]);
  });

  it("keep a well-known language's color from one person's page to the next", () => {
    const colorIn = (repos: Repo[]) => byLanguage(repos).groups.find((group) => group.id === "Go")!.color;
    expect(colorIn([...many(3, { language: "Go" })])).toBe(colorIn([...many(9, { language: "Haskell" }), ...many(5, { language: "Python" }), repo({ language: "Go" })]));
    const crowded = byLanguage([...many(9, { language: "Haskell" }), ...many(5, { language: "Python" }), repo({ language: "Go" })]).groups.map((group) => group.color);
    expect(new Set(crowded).size).toBe(3);
  });
});

it.each([[1, "a day"], [20, "20 days"], [45, "a month"], [400, "13 months"], [760, "2 years"]])("says %i days as %s", (days, words) => {
  expect(lengthOf(days)).toBe(words);
});

it("says how a repo is doing", () => {
  const words = (facts: Partial<Repo>) => lifeWords(repo(facts), NOW);
  expect([words({ pushed_at: daysAgo(1) }), words({ pushed_at: daysAgo(12) }), words({ pushed_at: daysAgo(95) }), words({ pushed_at: null }), words({ is_archived: true })])
    .toEqual(["updated this week", "updated in the last month", "no update in 3 months", "never updated", "dead"]);
});
