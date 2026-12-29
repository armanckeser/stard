import { expect, it, vi } from "vitest";
import { drawnPage } from "./drawn-page.test-helper";
import { screensIn } from "../scripts/built-pages";
import homeAbout from "./components/home-about.tsx?raw";
import navigation from "./lib/navigation.ts?raw";
import hub from "./routes/hub.tsx?raw";

// What crawlers and link previews read at the app's addresses, before any script runs.
// Regressions guarded: every address naming the front page as its own (issue #176 and Search Console's
// "Google chose different canonical"), a page with no words in it, and a first paint with no navigation.

vi.mock("@/lib/mode", () => ({ APP_MODE: "demo" }));
vi.mock("@/lib/demo", () => ({ DEMO: true, demoSnapshotUser: "site-owner" }));

const only = (html: string, pattern: RegExp) => {
  const found = [...html.matchAll(pattern)].map((match) => match[1]);
  expect(found, String(pattern)).toHaveLength(1);
  return found[0];
};

it.each([
  { address: "/compose", title: "GitHub profile README cards from your stars · Stard", canonical: "https://stard.armanckeser.com/compose", heading: "Find the dead repos in your GitHub stars" },
  { address: "/organize", title: "Organize your GitHub stars into Lists · Stard", canonical: "https://stard.armanckeser.com/organize", heading: "Organize your GitHub stars into Lists" },
  { address: "/wrapped", title: "GitHub Wrapped 2026 for your stars · Stard", canonical: "https://stard.armanckeser.com/wrapped", heading: "Find the dead repos in your GitHub stars" },
  // /hub shows the front page, so search engines keep one home page.
  { address: "/hub", title: "Stard: find the dead repos in your GitHub stars", canonical: "https://stard.armanckeser.com/", heading: "Find the dead repos in your GitHub stars" },
])("draws $address under its own title, address and words", async ({ address, title, canonical, heading }) => {
  // The build asks for each page with a slash at its end.
  const html = await drawnPage(`${address}/`);
  expect(only(html, /<title>([^<]*)<\/title>/g)).toBe(title);
  expect(only(html, /<link rel="canonical" href="([^"]*)"/g)).toBe(canonical);
  expect(only(html, /<meta property="og:url" content="([^"]*)"/g)).toBe(canonical);
  expect(only(html, /<meta property="og:title" content="([^"]*)"/g)).toBeTruthy();
  expect(only(html, /<div class="page-text" data-page-text=""><h1>([^<]*)<\/h1>/g)).toBe(heading);
  expect(html).toContain('<nav aria-label="Stard"');
});

it("gives an address with no page of its own the front page's title and no canonical link", async () => {
  const html = await drawnPage("/list/study-group");
  expect(only(html, /<title>([^<]*)<\/title>/g)).toBe("Stard: find the dead repos in your GitHub stars");
  expect(html).not.toContain('rel="canonical"');
});

// A visitor without a saved name lands on /hub; a crawler reads the words in the page. Both must say the same thing.
it("shows people the same words and links on Home as the page has for crawlers", async () => {
  const words = /<div class="page-text" data-page-text="">([\s\S]*?)<\/div>/.exec(await drawnPage("/hub"))![1];
  const screen = homeAbout + hub + navigation;
  for (const piece of words.replace(/<img[^>]*>/g, "").split(/<[^>]+>/).map((text) => text.trim()).filter(Boolean)) expect(screen, piece).toContain(piece);
  for (const [, href] of words.matchAll(/href="([^"]+)"/g)) expect(screen).toContain(`"${href}"`);
});

it("builds a page for every fixed route, and none for the layout or a screen with a parameter", () => {
  expect(screensIn(["__root.tsx", "index.tsx", "list.$listId.tsx", "run.tsx"])).toEqual(["/", "/run"]);
});
