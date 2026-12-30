// The content site's pages put their own CSS beside site/src/styles/site.css, all in one namespace.
// A class both define clashes: the shell's .bar once hid every chart bar on wide screens (#220, #223).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { REPO_HEALTH_CSS } from "../server/repo-health.ts";
import { REPO_PAGE_CSS } from "../worker/src/repo-page.ts";

/** Classes a stylesheet styles at the start of a selector, the ones a page's markup can trip over. */
function classes(css: string): Set<string> {
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(?:^|[{};])\s*([^{}@;]+)\{/g)];
  return new Set(rules.flatMap((rule) => rule[1].split(",")).map((selector) => selector.trim().match(/^\.([\w-]+)/)?.[1]).filter((name): name is string => !!name));
}

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Shared on purpose: the /repo pages also render without site.css (wrangler dev), so they carry the same look.
const SHARED = new Set(["muted", "panel", "btn"]);

// Regression guarded: the picks' numbers drawn white on white, since the app had no --bg for them.
it("names every color the pages in the app use", () => {
  const styles = read("src/content/content.css") + read("src/content/alternatives.css") + REPO_HEALTH_CSS;
  const named = new Set([...(styles + read("src/index.css")).matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]));
  const used = [...styles.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1]);
  expect(used.length).toBeGreaterThan(50);
  expect([...new Set(used)].filter((name) => !named.has(name))).toEqual([]);
});

describe("content site CSS", () => {
  const shell = classes(read("site/src/styles/site.css"));
  it.each([
    ["REPO_PAGE_CSS", REPO_PAGE_CSS],
    ["REPO_HEALTH_CSS", REPO_HEALTH_CSS],
  ])("%s uses no class name that site.css also styles", (_, css) => {
    const clash = [...classes(css)].filter((name) => shell.has(name) && !SHARED.has(name));
    expect(clash, "rename the class or scope the rule under the section's root").toEqual([]);
  });
});
