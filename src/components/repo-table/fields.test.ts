import { deriveRows, describeFilter, readAddress, scaleOf, writeAddress } from "@armanckeser/dataview";
import { describe, expect, it } from "vitest";
import type { Repo, StarList } from "@/lib/collections";
import { starsLink } from "@/lib/freshness";
import { archivedOf, repoView, withArchived } from "./fields";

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
const view = repoView({ lists: LISTS, listIdsByRepo: new Map([["both", ["l1", "l2"]], ["one", ["l1"]]]) });
const names = (repos: Repo[]) => repos.map((r) => r.name);
const open = (repos: Repo[], params: Record<string, unknown>) => names(deriveRows(view, withArchived(repos, archivedOf(params.archived)), readAddress(view, params)).rows);

describe("the stars table's fields", () => {
  it("leaves unscored repos out of a health range and last in either sort", () => {
    const repos = [repo("blank"), repo("low", { health_score: 2 }), repo("high", { health_score: 9 })];
    expect(open(repos, { healthMin: 1 })).toEqual(["low", "high"]);
    expect(open(repos, { sort: "health-low" })).toEqual(["low", "high", "blank"]);
  });

  it("orders health groups the way the column is sorted, with unscored always last", () => {
    const repos = [repo("blank"), repo("poor", { health_score: 3.9 }), repo("okay", { health_score: 4 }), repo("healthy", { health_score: 7 })];
    const labels = (sort: string) => deriveRows(view, repos, readAddress(view, { group: "health", sort })).groups!.map((group) => group.label);
    expect(labels("health-high")).toEqual(["Healthy", "Okay", "Poor", "Not scored yet"]);
    expect(labels("health-low")).toEqual(["Poor", "Okay", "Healthy", "Not scored yet"]);
  });

  it("shows a repo under every List that holds it, and the unsorted pile first", () => {
    const groups = deriveRows(view, [repo("both"), repo("one"), repo("loose")], readAddress(view, { group: "lists" })).groups!;
    expect(groups.map((group) => [group.label, names(group.rows)])).toEqual([
      ["Not in any list", ["loose"]], ["Homelab", ["both", "one"]], ["Reading", ["both"]],
    ]);
  });

  it("picks the repos in no List beside a real one, as older links do", () => {
    const repos = [repo("both"), repo("one"), repo("loose")];
    expect(open(repos, { lists: "+none" })).toEqual(["loose"]);
    expect(open(repos, { lists: "+none,+l2" })).toEqual(["both", "loose"]);
    expect(open(repos, { lists: "-none,-l2" })).toEqual(["one"]);
  });

  it("hides archived repos until asked, and can show only those", () => {
    const repos = [repo("live"), repo("old", { is_archived: true })];
    expect(open(repos, {})).toEqual(["live"]);
    expect(open(repos, { archived: "+true,+false" })).toEqual(["live", "old"]);
    expect(open(repos, { archived: "+true" })).toEqual(["old"]);
  });

  it("opens Explore's dormant link on every repo its chart counted, archived and never pushed too", () => {
    const repos = [repo("fresh", { pushed_at: daysAgo(3) }), repo("stale", { pushed_at: daysAgo(400) }), repo("dormant", { pushed_at: daysAgo(900), is_archived: true }), repo("never")];
    const params = starsLink({ freshness: "+stale,+dormant" });
    expect(open(repos, params)).toEqual(["stale", "dormant", "never"]);
    expect(describeFilter(view.field("pushed_at")!, readAddress(view, params).filters.pushed_at!)).toBe("is 1 to 2 years ago or over 2 years ago");
  });

  it("still reads links saved from the old table, and writes the page it opens with as a bare address", () => {
    const state = readAddress(view, { sort: "health_score-low", group: "lists", health_scoreMin: 3, lists: "+none", starred: "after:2026-11-10" });
    expect(state).toMatchObject({
      sort: { field: "health_score", dir: "asc" }, group: "lists",
      filters: { health_score: { op: "range", min: 3 }, lists: { op: "is", values: ["none"] }, starred_at: { op: "range", min: "2026-11-11" } },
    });
    expect(writeAddress(view, readAddress(view, {}))).toEqual({});
  });

  it.each([0, 1, 7, 1270, 238_411])("reaches whole star counts up to %i, and each step stays where it was put", (max) => {
    const stars = view.field("stars")!;
    const scale = scaleOf(stars.kind === "number" ? stars : (undefined as never), [repo("top", { stars: max })]);
    const steps = Array.from({ length: scale.steps + 1 }, (_, step) => step);
    const values = steps.map(scale.toValue);
    expect(values.every(Number.isInteger)).toBe(true);
    expect(Math.max(...values)).toBe(Math.max(1, max));
    expect(values.map(scale.toStep)).toEqual(steps);
  });
});
