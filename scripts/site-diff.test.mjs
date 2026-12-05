import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { diffSites } from "./site-diff.mjs";

function site(files) {
  const root = mkdtempSync(join(tmpdir(), "site-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const page = (head, body) => `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;
const head = `<title>A guide</title><meta property="og:title" content="A guide"><script type="application/ld+json">{"@type":"HowTo","name":"A"}</script>`;

describe("site diff", () => {
  it("passes a move that keeps every tag and sentence, in any layout", () => {
    const before = site({ "/g/index.html": page(head, `<nav>Old nav</nav><p>First step.</p><p>Second step.</p>`) });
    const after = site({ "/g/index.html": page(`<script type="application/ld+json">{"name":"A","@type":"HowTo"}</script>${head.split("<script")[0]}`, `<div><p>First step.</p></div><p>Second step.</p>`) });
    expect(diffSites(before, after).lost).toEqual([]);
  });

  it("reports a lost tag, sentence, page and sitemap URL", () => {
    const before = site({
      "/g/index.html": page(head, `<p>First step.</p><p>Second step.</p>`),
      "/h/index.html": page(head, ""),
      "/sitemap.xml": "<urlset><url><loc>https://x/g/</loc></url><url><loc>https://x/h/</loc></url></urlset>",
    });
    const after = site({
      "/g/index.html": page(`<title>A guide</title>`, `<p>First step.</p>`),
      "/sitemap.xml": "<urlset><url><loc>https://x/g/</loc></url></urlset>",
    });
    const lost = diffSites(before, after).lost.join("\n");
    expect(lost).toContain("/g/index.html: og:title");
    expect(lost).toContain("/g/index.html: jsonLd");
    expect(lost).toContain("Second step.");
    expect(lost).toContain("/h/index.html: missing");
    expect(lost).toContain("https://x/h/");
  });
});
