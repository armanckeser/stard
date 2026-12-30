import { expect, it, vi } from "vitest";
import { alternativesPages } from "../../scripts/alternatives/pages";
import { drawnPage } from "../drawn-page.test-helper";

// The alternatives pages as crawlers read them. Regression guarded: a page losing its address, its
// structured data or its picks when these moved into the app.

vi.mock("@/lib/mode", () => ({ APP_MODE: "demo" }));
vi.mock("@/lib/demo", () => ({ DEMO: true, demoSnapshotUser: "site-owner" }));
vi.mock("@/lib/demo-seed", () => ({ DRAWN_AT: 0, demoSeed: () => ({}) }));

const { pages, sitemap, top } = alternativesPages();

it("names in the two sitemaps only addresses that have a page", () => {
  const drawn = pages.map((page) => page.path);
  expect(sitemap.length).toBeGreaterThan(40);
  expect([...sitemap, ...top].filter((address) => address.startsWith("/alternatives/") && !drawn.includes(address))).toEqual([]);
});

it.each(["/alternatives/", "/alternatives/spotify/", "/alternatives/datadog/", "/alternatives/repo/minio/minio/", "/alternatives/permissive/redis/redis/"])(
  "draws %s under its own address, with one title, one heading and its list as data",
  async (address) => {
    const html = await drawnPage(address);
    expect([...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map((match) => match[1])).toEqual([`https://stard.armanckeser.com${address}`]);
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toMatch(/<script type="application\/ld\+json">\{"@context":"https:\/\/schema.org","@type":"ItemList"/);
  },
);
