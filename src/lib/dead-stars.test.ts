import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readDeadStars, replacementsFor, sortOut, type StarredRepo } from "./dead-stars";

const NOW = Date.parse("2026-12-28T00:00:00Z");

function repo(full_name: string, about: Partial<StarredRepo> = {}): StarredRepo {
  const [login, name] = full_name.split("/");
  return {
    id: full_name.length * 1000 + full_name.charCodeAt(0), node_id: "", name, full_name, owner: { login }, description: null, html_url: "",
    homepage: null, language: null, stargazers_count: 1, forks_count: 0, archived: false, pushed_at: "2026-12-01T00:00:00Z", created_at: null, ...about,
  };
}

test("an archived repo is dead however recent its last push, and is never counted as quiet too", () => {
  const found = sortOut([repo("a/fresh", { archived: true }), repo("b/old", { archived: true, pushed_at: "2015-01-01T00:00:00Z" }), repo("c/alive")], false, NOW);
  expect(found.archived.map((r) => r.full_name).sort()).toEqual(["a/fresh", "b/old"]);
  expect(found.quiet).toEqual([]);
});

test("quiet starts at two years without a push", () => {
  const found = sortOut([repo("a/two-years", { pushed_at: "2024-12-01T00:00:00Z" }), repo("b/one-year", { pushed_at: "2025-11-01T00:00:00Z" })], false, NOW);
  expect(found.quiet.map((r) => r.full_name)).toEqual(["a/two-years"]);
});

test("repos with a known replacement come before bigger ones without", () => {
  const found = sortOut([repo("nobody/knows", { archived: true, stargazers_count: 99_999 }), repo("Atom/Atom", { archived: true })], false, NOW);
  expect(found.archived.map((r) => r.full_name)).toEqual(["Atom/Atom", "nobody/knows"]);
  expect(replacementsFor("Atom/Atom").length).toBeGreaterThan(0);
});

let asked: string[];
let refuse: boolean;
beforeEach(() => {
  asked = [];
  refuse = false;
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(url);
    if (refuse) return new Response("{}", { status: 403 });
    const page = new URL(url).searchParams.get("page");
    return new Response(JSON.stringify([{ starred_at: "", repo: { ...repo(`x/page-${page}`), id: Number(page) } }]), { headers: { link: `<https://api.github.com/user/1/starred?per_page=100&page=14>; rel="last"` } });
  });
});
afterEach(() => vi.unstubAllGlobals());

test("an account with 14 pages has its oldest 10 pages read, once per visit", async () => {
  const found = await readDeadStars("abed-nadir");
  await readDeadStars("Abed-Nadir");
  expect(found).toMatchObject({ read: 10, more: true });
  const oldest = asked.filter((url) => url.includes("direction=asc"));
  expect(oldest).toHaveLength(10);
  // The newest page is read first, to learn how many there are.
  expect(asked).toHaveLength(11);
});

test("a read GitHub refused is tried again, never kept", async () => {
  refuse = true;
  await expect(readDeadStars("troy-barnes")).rejects.toThrow("60 an hour");
  refuse = false;
  await expect(readDeadStars("troy-barnes")).resolves.toMatchObject({ read: 10 });
});
