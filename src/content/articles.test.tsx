import { expect, it, vi } from "vitest";
import SITEMAP from "../../public/sitemap-pages.xml?raw";
import { articlesIn } from "../../scripts/built-pages";
import { drawnPage } from "../drawn-page.test-helper";

// The guides and the blog as crawlers read them. Regressions guarded: a new post that no sitemap names
// (self-hosted-2026 was missing for weeks), and a page that lost its words, structured data or address
// when these moved into the app.

vi.mock("@/lib/mode", () => ({ APP_MODE: "demo" }));
vi.mock("@/lib/demo", () => ({ DEMO: true, demoSnapshotUser: "site-owner" }));
vi.mock("@/lib/demo-seed", () => ({ DRAWN_AT: 0, demoSeed: () => ({}) }));

const files = Object.keys(import.meta.glob("../../content/*/*.md")).map((file) => file.split("/").slice(-2));
const addresses = ["guides", "blog"].flatMap((section) => articlesIn(section, files.filter(([folder]) => folder === section).map(([, name]) => name)));

it("names every guide and post in the sitemap, and nothing that isn't there", () => {
  const listed = [...SITEMAP.matchAll(/<loc>https:\/\/stard\.armanckeser\.com(\/(?:guides|blog)\/[^<]*)<\/loc>/g)].map((match) => match[1]);
  expect(listed.sort()).toEqual([...addresses].sort());
});

it.each(addresses)("draws %s under its own address, with one title and one heading", async (address) => {
  const html = await drawnPage(address);
  expect([...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map((match) => match[1])).toEqual([`https://stard.armanckeser.com${address}`]);
  expect(html.match(/<title>/g)).toHaveLength(1);
  expect(html.match(/<h1[ >]/g)).toHaveLength(1);
  expect(html.match(/property="og:title"/g)).toHaveLength(1);
});

it("keeps a guide's words, its links to headings and its structured data", async () => {
  const html = await drawnPage("/guides/github-star-lists-limit/");
  expect(html).toContain("Every GitHub account can make at most 32 Lists of starred repos");
  expect(html).toContain('<h2 id="work-with-the-cap">Work with the cap</h2>');
  expect(html).toMatch(/<script type="application\/ld\+json">\{"@context":"https:\/\/schema.org","@type":"TechArticle"/);
  // Its words are in the page once, not again as data for the app.
  expect(html.split("Every GitHub account can make at most 32 Lists")).toHaveLength(2);
});
