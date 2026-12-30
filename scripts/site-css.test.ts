// The pages people read share content.css, and the repo pages, which the Worker also draws without it,
// bring styles of their own. A class both define clashes: the shell's .bar once hid every chart bar on
// wide screens (#220, #223), and the blog's made the star history gray and twice as tall.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { REPO_HEALTH_CSS } from "../server/repo-health.ts";
import { REPO_PAGE_CSS } from "../server/repo-view.ts";

/** Classes a stylesheet styles at the start of a selector, the ones a page's markup can trip over. */
function classes(css: string): Set<string> {
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(?:^|[{};])\s*([^{}@;]+)\{/g)];
  return new Set(rules.flatMap((rule) => rule[1].split(",")).map((selector) => selector.trim().match(/^\.([\w-]+)/)?.[1]).filter((name): name is string => !!name));
}

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// The same look in both, on purpose.
const SHARED = new Set(["muted", "panel", "btn", "tabs", "cta"]);

it.each([
  ["REPO_PAGE_CSS", REPO_PAGE_CSS],
  ["REPO_HEALTH_CSS", REPO_HEALTH_CSS],
])("%s uses no class name that content.css also styles", (_, css) => {
  const shell = classes(read("src/content/content.css"));
  const clash = [...classes(css)].filter((name) => shell.has(name) && !SHARED.has(name));
  expect(clash, "rename the class or scope the rule under the section's root").toEqual([]);
});

// Regression guarded: the picks' numbers drawn white on white, since the app had no --bg for them.
it("names every color the pages in the app use", () => {
  const styles = read("src/content/content.css") + read("src/content/alternatives.css") + REPO_PAGE_CSS;
  const named = new Set([...(styles + read("src/index.css")).matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]));
  const used = [...styles.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1]);
  expect(used.length).toBeGreaterThan(50);
  expect([...new Set(used)].filter((name) => !named.has(name))).toEqual([]);
});

// Regression guarded: chart labels and a card's name in another typeface, since the app's own is named "Space Grotesk Variable".
it("asks for the app's typeface by its variable", () => {
  expect(read("src/content/content.css") + read("src/content/alternatives.css")).not.toContain("Space Grotesk");
});
