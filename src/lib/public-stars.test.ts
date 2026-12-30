// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";

// Regression guarded: Home and the stars table each read the same person's stars, 12 requests for 700
// stars where 7 do, out of the 60 an hour GitHub allows a visitor.

const PAGES = 7;
let asked: string[];
let refused: boolean;

function star(id: number) {
  return {
    starred_at: "2026-10-01T00:00:00Z",
    repo: {
      id, node_id: `R_${id}`, name: `project-${id}`, full_name: `greendale/project-${id}`, owner: { login: "greendale", avatar_url: "unused" },
      description: null, html_url: "", homepage: "", language: null, stargazers_count: id, forks_count: 0, archived: id % 100 === 0,
      pushed_at: "2026-12-01T00:00:00Z", created_at: null,
    },
  };
}

beforeEach(() => {
  sessionStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-30T12:00:00Z") });
  vi.stubEnv("VITE_DEMO", "1");
  asked = [];
  refused = false;
  vi.stubGlobal("fetch", async (input: string) => {
    if (!input.startsWith("https://api.github.com/")) return new Response("", { status: 404 });
    asked.push(input);
    if (refused) return new Response("{}", { status: 403 });
    const page = Number(new URL(input).searchParams.get("page"));
    const stars = Array.from({ length: 100 }, (_, index) => star((page - 1) * 100 + index + 1));
    return new Response(JSON.stringify(stars), { headers: { link: `<https://api.github.com/user/1/starred?per_page=100&page=${PAGES}>; rel="last"` } });
  });
  refresh();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** A refresh of the tab: the app starts over, and only what the browser keeps is left. */
const refresh = () => vi.resetModules();
const deadRepos = async (login: string) => (await import("./dead-stars")).readDeadStars(login);
const starsTable = async (login: string) => (await import("./demo-load-user")).loadUserStars(login, () => {});

test("the dead repos and the stars table share one read of someone's stars", async () => {
  expect(await deadRepos("abed-nadir")).toMatchObject({ read: 700, more: false, archived: { length: 7 } });
  expect(await starsTable("Abed-Nadir")).toMatchObject({ stars: 500, missed: null });
  expect(asked).toHaveLength(7);
});

test("two screens asking at the same moment share the read too", async () => {
  await Promise.all([deadRepos("abed-nadir"), starsTable("abed-nadir")]);
  expect(asked).toHaveLength(7);
});

test("a refresh of the tab reads nothing again, and shows the same stars", async () => {
  await deadRepos("abed-nadir");
  refresh();
  expect(await deadRepos("abed-nadir")).toMatchObject({ read: 700, archived: { length: 7 } });
  expect(asked).toHaveLength(7);
});

test("stars are read again after ten minutes", async () => {
  await starsTable("abed-nadir");
  vi.setSystemTime(new Date("2026-12-30T12:09:59Z"));
  refresh();
  await starsTable("abed-nadir");
  expect(asked).toHaveLength(5);

  vi.setSystemTime(new Date("2026-12-30T12:10:00Z"));
  refresh();
  await starsTable("abed-nadir");
  expect(asked).toHaveLength(10);
});

test("a page GitHub refused is asked for again", async () => {
  refused = true;
  await expect(starsTable("troy-barnes")).rejects.toThrow("60 an hour");
  refused = false;
  expect(await starsTable("troy-barnes")).toMatchObject({ stars: 500, missed: null });
});

test("another person's stars are never shown for this one", async () => {
  await starsTable("abed-nadir");
  await starsTable("troy-barnes");
  expect(asked.filter((url) => url.includes("/troy-barnes/"))).toHaveLength(5);
});

test("the browser keeps the stars of the last person only, so looking many people up never fills it", async () => {
  await starsTable("abed-nadir");
  await starsTable("troy-barnes");
  const kept = Object.keys(sessionStorage);
  expect(kept).toHaveLength(5);
  expect(kept.every((key) => key.includes("troy-barnes"))).toBe(true);
});

test("a browser that keeps nothing still shows the stars", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
  expect(await starsTable("abed-nadir")).toMatchObject({ stars: 500, missed: null });
});
