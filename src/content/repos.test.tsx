import { expect, it, vi } from "vitest";
import { drawnPage } from "../drawn-page.test-helper";

// The repo pages as the build draws them. Regression guarded: a page losing its address, its title or its
// structured data when these moved into the app.

vi.mock("@/lib/mode", () => ({ APP_MODE: "demo" }));
vi.mock("@/lib/demo", () => ({ DEMO: true, demoSnapshotUser: "site-owner" }));
vi.mock("@/lib/demo-seed", () => ({ DRAWN_AT: 0, demoSeed: () => ({}) }));
vi.mock("virtual:repo-pages", async () => ({ default: (await import("../../e2e/greendale-repos")).REPOS }));

it.each([
  ["/repo", "The most-starred GitHub repos · Stard", '"@type":"ItemList"'],
  ["/repo/greendale/paintball", "paintball star history, health score and similar repos", '"@type":"SoftwareSourceCode"'],
])("draws %s under its own address, with one title, one heading and what it is as data", async (address, title, kind) => {
  const html = await drawnPage(address);
  expect([...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map((match) => match[1])).toEqual([`https://stard.armanckeser.com${address}`]);
  expect([...html.split("</head>")[0].matchAll(/<title>([^<]*)/g)].map((match) => match[1])).toEqual([title]);
  expect(html.match(/<h1[ >]/g)).toHaveLength(1);
  expect(html).toContain(kind);
});
