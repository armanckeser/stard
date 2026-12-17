import { describe, expect, it } from "vitest";
import { alternativesPages, isLive, rank } from "./pages.ts";
import type { Facts } from "./refresh.ts";

const at = "2026-12-01T00:00:00Z";
const repo = (name: string, over: Partial<Facts>): Facts => ({ name, description: null, stars: 100, archived: false, pushedAt: "2026-11-01T00:00:00Z", license: null, spdx: "MIT", health: 5, signals: {}, ...over });

describe("alternatives lists", () => {
  it("keeps every title to 60 characters and every description to 160, so search results show them whole", () => {
    for (const page of alternativesPages().pages) {
      expect(page.title.length, page.title).toBeLessThanOrEqual(60);
      expect(page.description.length, page.description).toBeLessThanOrEqual(160);
    }
  });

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

  it("lists every pick on a tested page once: run by hand, or under Not tested", () => {
    const page = alternativesPages().pages.find((entry) => entry.path === "/alternatives/datadog/")!;
    const [ran, rest] = page.html.split('id="not-tested"');
    expect(rest.split("</ul>")[0].match(/<li>/g)).toHaveLength(8);
    for (const repo of ["SigNoz/signoz", "coroot/coroot", "prometheus/prometheus", "grafana/loki"]) expect(rest).not.toContain(`/repo/${repo}`);
    expect(rest.split("</ul>")[0]).not.toMatch(/undefined|<span><\/span>/);
    expect(ran.match(/<article/g)).toHaveLength(5);
    expect(JSON.parse(page.jsonLd).numberOfItems).toBe(13);
  });

  it("draws the tested MinIO page at the archived repo's URL, with the migration section and Ceph under Not tested", () => {
    const page = alternativesPages().pages.find((entry) => entry.path === "/alternatives/repo/minio/minio/")!;
    expect(page.title).toBe("MinIO alternatives tested: RustFS, SeaweedFS, Garage (2026)");
    const [ran, rest] = page.html.split('id="not-tested"');
    expect(ran.match(/<article/g)).toHaveLength(5);
    expect(ran).toContain('id="moving-off-minio"');
    expect(ran).toContain("<td data-label=\"Moving 3,000 files\">17.5 s</td>");
    expect(rest.split("</ul>")[0].match(/<li>/g)).toHaveLength(1);
    expect(rest).toContain("/repo/ceph/ceph");
  });
});
