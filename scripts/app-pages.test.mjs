import { readFileSync } from "node:fs";
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PAGE_HEADS, appPages, pageHtml } from "./app-pages.mjs";

// Issue #176: /compose answered 404 on the public demo though the app rendered.
describe("appPages", () => {
  it("gives every fixed route its own page, so Pages answers it with a 200", () => {
    const pages = appPages(readdirSync(new URL("../src/routes", import.meta.url)));
    expect(pages).toEqual(expect.arrayContaining(["compose.html", "explore.html", "game.html", "backups.html"]));
  });

  it("skips the root layout, the home page and routes with a parameter", () => {
    expect(appPages(["__root.tsx", "index.tsx", "list.$listId.tsx", "run.tsx"])).toEqual(["run.html"]);
  });
});

// /run and /compose pointed their canonical link at "/", so search engines folded them into the front page.
describe("pageHtml", () => {
  const front = `<title>Stard</title><meta name="description" content="Front." /><meta property="og:title" content="Stard" />` +
    `<link rel="canonical" href="https://stard.armanckeser.com/"><meta property="og:url" content="https://stard.armanckeser.com/">`;

  it("points each page's canonical link and og:url at the page itself", () => {
    const page = pageHtml(front, "compose.html");
    expect(page).toContain('<link rel="canonical" href="https://stard.armanckeser.com/compose">');
    expect(page).toContain('<meta property="og:url" content="https://stard.armanckeser.com/compose">');
  });

  it("gives the organizer page its own title and description", () => {
    const page = pageHtml(front, "organize.html");
    expect(page).toContain("<title>Organize your GitHub stars into Lists · Stard</title>");
    expect(page).toContain(`<meta name="description" content="${PAGE_HEADS["organize.html"].description}"`);
    expect(page).toContain('<meta property="og:title" content="Organize your GitHub stars into Lists · Stard"');
  });

  // OpenSEO audit 12-14: / and /organize had the same text, so neither ranked on its own.
  it("gives the organizer page its own text, apart from the home page's", () => {
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    const page = pageHtml(html, "organize.html");
    expect(page).toContain("<h1>Organize your GitHub stars into Lists</h1>");
    expect(page).not.toContain("<h2>Stard: a GitHub stars manager</h2>");
  });

  // A visitor lands on /hub, a crawler without JavaScript reads index.html: both must say the same thing.
  it("shows people the same headings, text and links on the hub as index.html shows crawlers", () => {
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8").match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
    const app = readFileSync(new URL("../src/components/home-about.tsx", import.meta.url), "utf8") + readFileSync(new URL("../src/routes/hub.tsx", import.meta.url), "utf8");
    const plain = (text) => text.replace(/<[^>]+>/g, "").replace(/&#39;|'/g, "'").replace(/\s+/g, " ").trim();
    for (const [, block] of html.matchAll(/<(?:h1|h2|p|li)>([\s\S]*?)<\/(?:h1|h2|p|li)>/g)) {
      const words = plain(block);
      for (const piece of words.split(/(?<=[.?!])\s+/)) expect(plain(app.replace(/\{" "\}/g, " ")), piece).toContain(piece.replace(/\s+$/, ""));
    }
    for (const [, href] of html.matchAll(/href="([^"]+)"/g)) expect(app).toContain(`href="${href}"`);
  });

  // Search Console: "Duplicate, Google chose different canonical than user" for /hub.
  it("keeps the front page's canonical link on /hub, which shows the front page", () => {
    expect(pageHtml(front, "hub.html")).toContain('<link rel="canonical" href="https://stard.armanckeser.com/">');
  });

  it("keeps the front page's title on pages nobody searches for", () => {
    expect(pageHtml(front, "backups.html")).toContain("<title>Stard</title>");
  });
});
