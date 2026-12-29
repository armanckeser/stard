import { describe, expect, it } from "vitest";
import { freshnessOf, isQuiet } from "./freshness";

const NOW = Date.parse("2026-10-26T00:00:00Z");
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

describe("freshnessOf", () => {
  it("buckets by days since the last push", () => {
    expect(freshnessOf(daysAgo(10), NOW)).toBe("active");
    expect(freshnessOf(daysAgo(200), NOW)).toBe("aging");
    expect(freshnessOf(daysAgo(400), NOW)).toBe("stale");
    expect(freshnessOf(daysAgo(800), NOW)).toBe("dormant");
  });

  it("puts the boundary day in the older bucket, as the table does", () => {
    expect(freshnessOf(daysAgo(180), NOW)).toBe("aging");
  });

  it("treats a repo with no push date as dormant", () => {
    expect(freshnessOf(null, NOW)).toBe("dormant");
  });
});

describe("isQuiet", () => {
  it("counts archived repos and repos with no push in six months as quiet", () => {
    expect(isQuiet({ is_archived: true, pushed_at: daysAgo(1) }, NOW)).toBe(true);
    expect(isQuiet({ is_archived: false, pushed_at: daysAgo(200) }, NOW)).toBe(true);
    expect(isQuiet({ is_archived: false, pushed_at: null }, NOW)).toBe(true);
    expect(isQuiet({ is_archived: false, pushed_at: daysAgo(30) }, NOW)).toBe(false);
  });
});
