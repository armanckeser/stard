import { describe, expect, it } from "vitest";
import { isLive, rank } from "./build.ts";
import type { Facts } from "./refresh.ts";

const at = "2026-12-01T00:00:00Z";
const repo = (name: string, over: Partial<Facts>): Facts => ({ name, description: null, stars: 100, archived: false, pushedAt: "2026-11-01T00:00:00Z", license: null, spdx: "MIT", health: 5, signals: {}, ...over });

describe("alternatives lists", () => {
  it("leaves archived and year-quiet repos off a list", () => {
    expect(isLive(repo("a/a", { archived: true }), at)).toBe(false);
    expect(isLive(repo("a/b", { pushedAt: "2025-11-01T00:00:00Z" }), at)).toBe(false);
    expect(isLive(repo("a/c", {}), at)).toBe(true);
  });

  it("ranks by health before stars", () => {
    const repos = { "a/low": repo("a/low", { health: 6, stars: 90_000 }), "a/high": repo("a/high", { health: 9, stars: 10 }), "a/dead": repo("a/dead", { archived: true, health: 10 }) };
    const rows = rank([{ repo: "a/low", platforms: "" }, { repo: "a/high", platforms: "" }, { repo: "a/dead", platforms: "" }], repos, at);
    expect(rows.map((row) => row.facts.name)).toEqual(["a/high", "a/low"]);
  });
});
