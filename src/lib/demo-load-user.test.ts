// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const LIMIT = "GitHub's limit for signed-out requests is 60 an hour. Try again later, or self-host it.";

function star(id: number) {
  return {
    starred_at: "2026-10-01T00:00:00Z",
    repo: {
      id, node_id: `R_${id}`, name: `project-${id}`, full_name: `greendale/project-${id}`, owner: { login: "greendale" },
      description: null, html_url: "", homepage: "", language: null, stargazers_count: id, forks_count: 0, archived: false,
      pushed_at: null, created_at: null,
    },
  };
}

/** 7 pages of 100, page 2 opening with page 1's last star as when one is added during the read. */
function stars(page: number) {
  return Array.from({ length: 100 }, (_, index) => star((page - 1) * 100 + index + (page > 1 && index === 0 ? 0 : 1)));
}

let release: () => void;
let asked: number[];
let refused: number[];

beforeEach(() => {
  sessionStorage.clear();
  // The demo's collections are in memory; mode.ts picks them when it loads.
  vi.resetModules();
  vi.stubEnv("VITE_DEMO", "1");
  asked = [];
  refused = [];
  const held = new Promise<void>((resolve) => { release = resolve; });
  vi.stubGlobal("fetch", async (input: string) => {
    if (!input.startsWith("https://api.github.com/")) return new Response("", { status: 404 });
    const page = Number(new URL(input).searchParams.get("page"));
    asked.push(page);
    if (page > 1) await held;
    if (refused.includes(page)) return new Response("{}", { status: 403 });
    return new Response(JSON.stringify(stars(page)), { headers: { link: `<https://api.github.com/user/1/starred?per_page=100&page=7>; rel="last"` } });
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function load() {
  const { loadUserStars } = await import("./demo-load-user");
  const { repoCollection } = await import("./collections");
  return { loading: loadUserStars("abed-nadir", () => {}), shown: () => repoCollection.toArray.length };
}

test("the first 100 stars show while the next four pages are read together", async () => {
  const { loading, shown } = await load();

  await vi.waitFor(() => expect(asked).toEqual([1, 2, 3, 4, 5]));
  expect(shown()).toBe(100);

  release();
  expect(await loading).toMatchObject({ stars: 496, missed: null });
  expect(shown()).toBe(496);
});

test("a refused page keeps the stars that were read and says why the rest are missing", async () => {
  refused = [4];
  const { loading, shown } = await load();
  release();

  expect(await loading).toMatchObject({ stars: 398, missed: LIMIT });
  expect(shown()).toBe(398);
});
