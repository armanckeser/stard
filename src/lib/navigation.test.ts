import { describe, expect, it } from "vitest";
import { JOBS, jobsFor, whereIs, type Page } from "./navigation";

// Regression guarded: Wrapped, the guides and the alternatives were built and never linked from the
// app's sidebar, and the guide pages' own copy of it sent "All Stars" to the home page.

const labels = (build: "server" | "demo" | "local") => Object.fromEntries(jobsFor(build).map((job) => [job.label, job.pages.map((page) => page.label)]));

describe("the navigation", () => {
  it("reaches every page of the app", () => {
    const routes = Object.keys(import.meta.glob("../routes/*.tsx")).map((file) => file.replace("../routes", "").replace(/_?((\.\$\w*)+|\.index)?\.tsx$/, "")).filter((route) => !["/__root", "/index", "/$"].includes(route));
    expect(routes.length).toBeGreaterThan(10);
    expect(routes.filter((route) => !whereIs(route))).toEqual([]);
  });

  it("offers each build only the pages it has", () => {
    expect(labels("demo").Stars).toEqual(["All stars", "Dead repos"]);
    expect(labels("local").Stars).toEqual(["All stars", "Backups"]);
    expect(labels("server").Stars).toEqual(["All stars"]);
    expect(labels("server").Insights).toEqual(["Early finds", "2026 Wrapped", "Your taste"]);
  });

  it("keeps Wrapped inside the app in every build", () => {
    // Regression guarded: Wrapped opening a page of another look, with a reload and no way back but the browser's.
    for (const build of ["server", "demo", "local"] as const) {
      expect(jobsFor(build).flatMap((job) => job.pages).find((page) => page.path === "/wrapped")?.onSite).toBeUndefined();
    }
  });

  it("never sends a link to the bare address, which opens Home on the demo", () => {
    expect(JOBS.flatMap((job) => (job.pages as readonly Page[]).map((page) => page.path))).not.toContain("/");
  });
});

it.each([
  ["/", "Stars", "All stars"],
  ["/list/abc", "Stars", "All stars"],
  ["/explore", "Insights", "Your taste"],
  ["/wrapped/octocat", "Insights", "2026 Wrapped"],
  ["/game", "Play", "Battle a friend"],
  ["/team", "Play", "Match"],
  ["/repo/vuejs/core", "Discover", "Most-starred repos"],
  ["/guides/", "Discover", "Guides"],
  ["/guides", "Discover", "Guides"],
  ["/alternatives/repo/minio/minio/", "Discover", "Alternatives"],
])("places %s under %s, %s", (address, job, page) => {
  const found = whereIs(address);
  expect([found?.job.label, found?.page.label]).toEqual([job, page]);
});

it.each(["/nowhere", "/reports", "/playground"])("places %s nowhere", (address) => {
  expect(whereIs(address)).toBeUndefined();
});
