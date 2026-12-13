import { describe, expect, test } from "vitest";
import { compareHealth, healthBucket } from "./health-bucket";
import type { Repo } from "@/lib/collections";
import { buildRepoRegistry } from "./registry";
import type { ThreeStateFilter } from "@/components/views/data-table";

function repo(overrides: Partial<Repo>): Repo {
  return {
    id: "1",
    github_id: 1,
    node_id: "R_1",
    name: "r",
    full_name: "a/r",
    owner: "a",
    description: null,
    url: "https://github.com/a/r",
    homepage: null,
    language: "TypeScript",
    stars: 10,
    forks: 1,
    topics: "",
    starred_at: "2026-01-01T00:00:00Z",
    is_archived: false,
    pushed_at: "2026-06-01T00:00:00Z",
    created_at: "2025-01-01T00:00:00Z",
    imported_at: "2026-01-01T00:00:00Z",
    health_score: null,
    health_data: null,
    health_refreshed_at: null,
    notes: null,
    usefulness_rating: null,
    ...overrides,
  } as Repo;
}

describe("healthBucket", () => {
  test("follows the badge colours: red under 4, muted to 6.9, normal from 7", () => {
    expect(healthBucket(null)).toBe("unscored");
    expect(healthBucket(undefined)).toBe("unscored");
    expect(healthBucket(0)).toBe("dying");
    expect(healthBucket(3.9)).toBe("dying");
    expect(healthBucket(4)).toBe("ok");
    expect(healthBucket(6.9)).toBe("ok");
    expect(healthBucket(7)).toBe("healthy");
    expect(healthBucket(10)).toBe("healthy");
  });
});

describe("compareHealth", () => {
  test("best first sorts low scores last", () => {
    const scores = [5, 9, null, 2];
    const sorted = [...scores].sort((a, b) => compareHealth(a, b, "best"));
    expect(sorted).toEqual([9, 5, 2, null]);
  });

  test("worst first still keeps unscored at the bottom", () => {
    const scores = [5, 9, null, 2];
    const sorted = [...scores].sort((a, b) => compareHealth(a, b, "worst"));
    expect(sorted).toEqual([2, 5, 9, null]);
  });

  test("two unscored repos tie", () => {
    expect(compareHealth(null, null, "best")).toBe(0);
  });
});

describe("the repo registry exposes health even before anything is scored", () => {
  const unscored = [repo({ id: "a" }), repo({ id: "b" })];

  test("a Health filter and a health sort exist on an all-unscored table", () => {
    const { registry, sortDefinitions } = buildRepoRegistry(unscored);
    expect(registry.health).toBeDefined();
    expect(registry.health_score).toBeDefined();
    const sortValues = sortDefinitions.map((s) => s.value);
    expect(sortValues).toContain("health_score-high");
    expect(sortValues).toContain("health_score-low");
  });

  test("the Health filter keeps only the buckets picked", () => {
    const { registry } = buildRepoRegistry([
      repo({ id: "dead", health_score: 1.2 }),
      repo({ id: "fine", health_score: 5 }),
      repo({ id: "great", health_score: 9.4 }),
      repo({ id: "new" }),
    ]);
    const pick = (bucket: string) => {
      const filter: ThreeStateFilter = { mode: "include", values: [bucket] };
      return ["dead", "fine", "great", "new"].filter((id) => {
        const item =
          id === "dead" ? repo({ id, health_score: 1.2 })
          : id === "fine" ? repo({ id, health_score: 5 })
          : id === "great" ? repo({ id, health_score: 9.4 })
          : repo({ id });
        return registry.health.match(item, filter);
      });
    };
    expect(pick("dying")).toEqual(["dead"]);
    expect(pick("ok")).toEqual(["fine"]);
    expect(pick("healthy")).toEqual(["great"]);
    expect(pick("unscored")).toEqual(["new"]);
  });

  test("a score range leaves unscored repos out once a bound is set", () => {
    const { registry } = buildRepoRegistry([repo({ health_score: 6 }), repo({})]);
    const dimension = registry.health_score;
    if (dimension.type !== "range") throw new Error("health_score should be a range filter");

    const scored = repo({ health_score: 6 });
    const unscored = repo({});

    expect(dimension.match(scored, { min: 4, max: 7 })).toBe(true);
    expect(dimension.match(scored, { min: 7 })).toBe(false);
    expect(dimension.match(unscored, {})).toBe(true);
    expect(dimension.match(unscored, { min: 0 })).toBe(false);
  });
});
