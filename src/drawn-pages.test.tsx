import { expect, it, vi } from "vitest";
import { drawnPage } from "./drawn-page.test-helper";
import { screensIn } from "../scripts/built-pages";

// What crawlers and link previews read at the app's addresses, before any script runs.
// Regressions guarded: every address naming the front page as its own (issue #176 and Search Console's
// "Google chose different canonical"), a page with no words in it, and a first paint with no navigation.

vi.mock("@/lib/mode", () => ({ APP_MODE: "demo" }));
vi.mock("@/lib/demo", () => ({ DEMO: true, demoSnapshotUser: "site-owner" }));

vi.mock("@/lib/demo-seed", () => ({
  DRAWN_AT: Date.parse("2026-12-01T00:00:00Z"),
  demoSeed: () => ({ repos: [{ id: "1", github_id: 1, name: "study-room", full_name: "greendale/study-room", owner: "greendale", url: "", description: null, language: "Go", stars: 7, forks: 0, topics: null, starred_at: "2026-02-01T00:00:00Z", is_archived: false, pushed_at: "2026-11-01T00:00:00Z", health_score: 8, notes: null, usefulness_rating: null }], lists: [], list_items: [] }),
}));

const only = (html: string, pattern: RegExp) => {
  // React leaves an empty comment between two pieces of text.
  const found = [...html.replaceAll("<!-- -->", "").matchAll(pattern)].map((match) => match[1]);
  expect(found, String(pattern)).toHaveLength(1);
  return found[0];
};

it.each([
  { address: "/compose", title: "GitHub profile README cards from your stars · Stard", canonical: "https://stard.armanckeser.com/compose", heading: "Find the dead repos in your GitHub stars" },
  { address: "/organize", title: "Organize your GitHub stars into Lists · Stard", canonical: "https://stard.armanckeser.com/organize", heading: "All stars" },
  { address: "/wrapped", title: "GitHub Wrapped 2026 for your stars · Stard", canonical: "https://stard.armanckeser.com/wrapped", heading: "GitHub Wrapped 2026, for your stars" },
  // /hub shows the front page, so search engines keep one home page.
  { address: "/hub", title: "Stard: find the dead repos in your GitHub stars", canonical: "https://stard.armanckeser.com/", heading: "Find the dead repos in your GitHub stars" },
])("draws $address under its own title, address and words", async ({ address, title, canonical, heading }) => {
  // The build asks for each page with a slash at its end.
  const html = await drawnPage(`${address}/`);
  expect(only(html, /<title>([^<]*)<\/title>/g)).toBe(title);
  expect(only(html, /<link rel="canonical" href="([^"]*)"/g)).toBe(canonical);
  expect(only(html, /<meta property="og:url" content="([^"]*)"/g)).toBe(canonical);
  expect(only(html, /<meta property="og:title" content="([^"]*)"/g)).toBeTruthy();
  expect(only(html, /<h1[^>]*>([^<]*)<\/h1>/g)).toBe(heading);
  expect(html).toContain('<nav aria-label="Stard"');
});

it("gives an address with no page of its own the front page's title and no canonical link", async () => {
  const html = await drawnPage("/list/study-group");
  expect(only(html, /<title>([^<]*)<\/title>/g)).toBe("Stard: find the dead repos in your GitHub stars");
  expect(html).not.toContain('rel="canonical"');
});

it("draws the stars table with its rows, and keeps the organizer's words for whoever runs no script", async () => {
  const html = await drawnPage("/organize/");
  expect(html).toContain("greendale/study-room");
  expect(only(html, /<noscript data-page-text="">([\s\S]*?)<\/noscript>/g)).toContain("move them into GitHub Lists in bulk");
});

it("draws a game with the rail beside it and nothing else, as it plays", async () => {
  // Regression guarded: the build asks for "/run/", which got the ordinary page's layout and jumped.
  const html = await drawnPage("/run/");
  expect(html).toContain("game-rail");
  expect(html).not.toContain("<main");
});

it("builds a page for every fixed route, and none for the layout or a screen with a parameter", () => {
  expect(screensIn(["__root.tsx", "index.tsx", "list.$listId.tsx", "run.tsx"])).toEqual(["/", "/run"]);
});
