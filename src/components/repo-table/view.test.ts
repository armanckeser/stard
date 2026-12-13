import { describe, expect, it } from "vitest";
import type { Repo, StarList } from "@/lib/collections";
import { starsLink } from "@/lib/freshness";
import { repoFields } from "./fields";
import { describeFilter, filterRepos, groupRepos, parseView, serializeView, sortRepos, sortWords, type Filter, type ViewState } from "./view";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS).toISOString();

function repo(name: string, facts: Partial<Repo> = {}): Repo {
  return {
    id: name, github_id: 1, node_id: name, name, full_name: `acme/${name}`, owner: "acme", description: null, url: "", homepage: null,
    language: null, stars: 0, forks: 0, topics: null, starred_at: null, notes: null, usefulness_rating: null, imported_at: "",
    health_score: null, health_data: null, health_refreshed_at: null, is_archived: false, pushed_at: null, created_at: null, ...facts,
  };
}

const LISTS = [{ id: "l1", name: "Homelab" }, { id: "l2", name: "Reading" }] as StarList[];
const fields = repoFields({ lists: LISTS, listIdsByRepo: new Map([["both", ["l1", "l2"]], ["one", ["l1"]]]) });
const field = (id: string) => fields.find((candidate) => candidate.id === id)!;
const view = (patch: Partial<ViewState> = {}): ViewState => ({ ...parseView({}, fields), ...patch });
const names = (repos: Repo[]) => repos.map((r) => r.name);
const kept = (repos: Repo[], id: string, filter: Filter) => names(filterRepos(repos, fields, view({ filters: { [id]: filter } })));

describe("sorting", () => {
  it("calls a score's ends highest and lowest, never most and fewest", () => {
    expect(sortWords(field("health_score"), "desc")).toBe("Highest first");
    expect(sortWords(field("health_score"), "asc")).toBe("Lowest first");
  });

  it("puts repos with no score last both ways, so lowest first never opens on blanks", () => {
    const repos = [repo("blank"), repo("low", { health_score: 2 }), repo("high", { health_score: 9 })];
    expect(names(sortRepos(repos, fields, { field: "health_score", direction: "asc" }))).toEqual(["low", "high", "blank"]);
    expect(names(sortRepos(repos, fields, { field: "health_score", direction: "desc" }))).toEqual(["high", "low", "blank"]);
  });
});

describe("filtering", () => {
  it("leaves unscored repos out of a health range: the old filter let them all through", () => {
    const repos = [repo("blank"), repo("low", { health_score: 2 }), repo("high", { health_score: 9 })];
    expect(kept(repos, "health_score", { min: 1 })).toEqual(["low", "high"]);
    expect(kept(repos, "health_score", { max: 5 })).toEqual(["low"]);
  });

  it("splits languages by is, is not, is empty and is not empty", () => {
    const repos = [repo("py", { language: "Python" }), repo("go", { language: "Go" }), repo("none")];
    expect(kept(repos, "language", { op: "is", values: ["Python", "Go"] })).toEqual(["py", "go"]);
    expect(kept(repos, "language", { op: "not", values: ["Python"] })).toEqual(["go", "none"]);
    expect(kept(repos, "language", { op: "empty", values: [] })).toEqual(["none"]);
    expect(kept(repos, "language", { op: "filled", values: [] })).toEqual(["py", "go"]);
  });

  it("reads before and after as a span with both days left out", () => {
    const repos = ["2026-11-10", "2026-11-11", "2026-11-30", "2026-12-01"].map((day) => repo(day, { pushed_at: `${day}T12:00:00` }));
    expect(kept(repos, "pushed_at", { op: "is", values: ["after:2026-11-10", "before:2026-12-01"] })).toEqual(["2026-11-11", "2026-11-30"]);
    expect(kept(repos, "pushed_at", { op: "is", values: ["on:2026-11-10"] })).toEqual(["2026-11-10"]);
    expect(kept(repos, "pushed_at", { op: "not", values: ["on:2026-11-10"] })).toEqual(["2026-11-11", "2026-11-30", "2026-12-01"]);
  });

  it("hides archived repos until asked, and can show only those", () => {
    const repos = [repo("live"), repo("old", { is_archived: true })];
    expect(names(filterRepos(repos, fields, view()))).toEqual(["live"]);
    expect(names(filterRepos(repos, fields, view({ archived: "show" })))).toEqual(["live", "old"]);
    expect(names(filterRepos(repos, fields, view({ archived: "only" })))).toEqual(["old"]);
  });
});

describe("grouping", () => {
  const scored = [repo("blank"), repo("poor", { health_score: 3.9 }), repo("okay", { health_score: 4 }), repo("healthy", { health_score: 7 })];
  const labels = (direction: "asc" | "desc") => groupRepos(scored, field("health_score"), { field: "health_score", direction }).map((group) => group.label);

  it("orders health groups the way the column is sorted, with unscored always last", () => {
    expect(labels("desc")).toEqual(["Healthy", "Okay", "Poor", "Not scored yet"]);
    expect(labels("asc")).toEqual(["Poor", "Okay", "Healthy", "Not scored yet"]);
  });

  it("shows a repo under every List that holds it, and the unsorted pile first", () => {
    const groups = groupRepos([repo("both"), repo("one"), repo("loose")], field("lists"), view().sort);
    expect(groups.map((group) => [group.label, names(group.repos)])).toEqual([
      ["Not in any list", ["loose"]], ["Homelab", ["both", "one"]], ["Reading", ["both"]],
    ]);
  });
});

describe("the page's address", () => {
  it("gives back every kind of filter it wrote", () => {
    const state = view({
      sort: { field: "health_score", direction: "asc" }, group: "pushed_at", archived: "only", search: "cli", page: 2,
      filters: {
        health_score: { min: 4, max: 6.9 }, language: { op: "not", values: ["C++", "Go"] }, lists: { op: "empty", values: [] },
        topics: { op: "filled", values: [] }, starred_at: { op: "is", values: ["after:2026-11-10", "before:2026-12-01"] },
      },
    });
    expect(parseView(serializeView(state, fields), fields)).toEqual(state);
  });

  it("remembers that someone turned grouping off", () => {
    expect(serializeView(view({ group: null }), fields)).toEqual({ group: "none" });
    expect(parseView({ group: "none" }, fields).group).toBeNull();
    expect(parseView({}, fields).group).toBeUndefined();
  });

  it("stays bare for the view the page opens with", () => {
    expect(serializeView(view(), fields)).toEqual({});
  });

  it("opens Explore's dormant link on every repo its chart counted, archived and never pushed too", () => {
    const repos = [repo("fresh", { pushed_at: daysAgo(3) }), repo("stale", { pushed_at: daysAgo(400) }), repo("dormant", { pushed_at: daysAgo(900), is_archived: true }), repo("never")];
    const state = parseView(starsLink({ freshness: "+stale,+dormant" }), fields);
    expect(names(filterRepos(repos, fields, state))).toEqual(["stale", "dormant", "never"]);
    expect(describeFilter(field("pushed_at"), state.filters.pushed_at)).toBe("1 to 2 years ago or over 2 years ago");
  });

  it("still reads links saved from the old table", () => {
    const state = parseView({ sort: "health_score-low", group: "lists", health_scoreMin: 3, lists: "+none", archived: "+true" }, fields);
    expect(state).toMatchObject({
      sort: { field: "health_score", direction: "asc" }, group: "lists", archived: "only",
      filters: { health_score: { min: 3 }, lists: { op: "is", values: ["none"] } },
    });
  });
});

describe("a pile and a List together", () => {
  it("picks the repos in no List beside a real one, as older links do", () => {
    const repos = [repo("both"), repo("one"), repo("loose")];
    const pick = (lists: string) => names(filterRepos(repos, fields, parseView({ lists }, fields)));
    expect(pick("+none")).toEqual(["loose"]);
    expect(pick("+none,+l2")).toEqual(["both", "loose"]);
    expect(pick("-none,-l2")).toEqual(["one"]);
  });
});

describe("the stars slider", () => {
  const stars = field("stars");
  const scaleTo = (max: number) => (stars.kind === "number" ? stars.scale([repo("top", { stars: max })]) : undefined)!;

  it.each([0, 1, 7, 1270, 238_411])("reaches whole counts up to %i, and each step stays where it was put", (max) => {
    const scale = scaleTo(max);
    const steps = Array.from({ length: scale.steps + 1 }, (_, step) => step);
    const values = steps.map(scale.toValue);
    expect(values.every(Number.isInteger)).toBe(true);
    expect(Math.max(...values)).toBe(Math.max(1, max));
    expect(values.map(scale.toStep)).toEqual(steps);
  });
});
