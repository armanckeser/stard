import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { fakeGitHub, unreachable } from "./fake-github.test-helper.ts";
import type { RepoHealth } from "../../server/repo-health.ts";
import type { HealthStore } from "./repo-health.ts";
import { WRITTEN_AT } from "./edge-cache.ts";
import { clip } from "../../server/repo-view.ts";
import { repoPages, type RepoPageDeps } from "./repo-page.ts";

// A page per repo, for people who search a repo's stars (worker/src/repo-page.ts).
// GitHub is faked at fetch with invented Greendale repos.

class MemoryCache {
  readonly entries = new Map<string, Response>();

  async match(request: RequestInfo | URL): Promise<Response | undefined> {
    return this.entries.get(new Request(request).url)?.clone();
  }

  async put(request: RequestInfo | URL, response: Response): Promise<void> {
    this.entries.set(new Request(request).url, response.clone());
  }
}

let cache: MemoryCache;
let pending: Promise<unknown>[];

const deps = (): RepoPageDeps => ({ cache, now: Date.parse("2026-11-22T12:00:00Z"), waitUntil: (work) => void pending.push(work), token: "test-token" });
const open = async (path: string) => (await repoPages(new URL(path, "https://stard.example"), deps()))!;

beforeEach(() => {
  cache = new MemoryCache();
  pending = [];
  vi.stubGlobal("fetch", fakeGitHub);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a repo's page", () => {
  test("is HTML a search engine can read: the exact stars, the card's numbers, and a way into a run", async () => {
    const reply = await open("/repo/inspector-spacetime/constables");
    const page = await reply.text();
    expect(reply.status).toBe(200);
    expect(page).toContain("<title>constables star history, health score and similar repos</title>");
    expect(page).toMatch(/<dt>HP<\/dt><dd>\d+<\/dd>/);
    expect(page).toContain("<svg");
    expect(page).toContain('href="/run"');
  });

  test("shows the repo's health: stars per week, a year of activity, the score's parts and the license", async () => {
    const page = await (await open("/repo/inspector-spacetime/constables")).text();
    // The fake star history gains 30, 29, 28 and 27 stars in the last four weeks.
    expect(page).toContain("+114 stars in the last 4 weeks");
    expect(page).toMatch(/<b>360<\/b><span class="muted"> in 12 months/);
    expect(page).toContain('<span class="badge alive">Alive</span>');
    expect(page).toContain("Recent commits");
    expect(page).toContain("<b>MIT</b> Permissive");
    expect(page).toContain('"@type":"SoftwareSourceCode"');
  });

  test("calls a repo with no commit in six months quiet", async () => {
    const page = await (await open("/repo/greendale/human-being")).text();
    expect(page).toContain('<span class="badge quiet">Quiet</span>');
  });

  test("reads a repo's health from the store when it's under a day old, without asking GitHub", async () => {
    const kept = new Map<string, { name: string; health: RepoHealth; readAt: number }>();
    const health: HealthStore = { read: async (names) => names.flatMap((name) => kept.get(name.toLowerCase()) ?? []), keep: async (name, value, readAt) => void kept.set(name.toLowerCase(), { name: name.toLowerCase(), health: value, readAt }) };
    await repoPages(new URL("https://stard.example/repo/inspector-spacetime/constables"), { ...deps(), health });
    expect(kept.has("inspector-spacetime/constables")).toBe(true);
    const asked = vi.fn(fakeGitHub);
    vi.stubGlobal("fetch", asked);
    cache = new MemoryCache();
    await repoPages(new URL("https://stard.example/repo/inspector-spacetime/constables"), { ...deps(), health });
    expect(asked.mock.calls.some(([input]) => String(input).includes("stargazers/history"))).toBe(false);
  });

  test("links to the other most-starred repos, so a crawler finds them all", async () => {
    const page = await (await open("/repo/honda-dealership/sponsor-11")).text();
    expect(page).toContain("number 1 of the most-starred repos");
    expect(page).toContain('<li><a href="/repo/honda-dealership/sponsor-10"');
    expect(page).not.toContain('<li><a href="/repo/honda-dealership/sponsor-11"');
  });

  test("of one of the most-starred repos is indexed, with its address as the canonical link", async () => {
    const page = await (await open("/repo/honda-dealership/sponsor-11")).text();
    expect(page).toContain('<link rel="canonical" href="https://stard.armanckeser.com/repo/honda-dealership/sponsor-11">');
  });

  test("of any other repo is drawn for visitors but not indexed, and sends its alike repos outside the list to GitHub", async () => {
    // The day's most-starred list holds one of the repos like constables; crawlers reach only that one through the page.
    const top = new Request("https://stard.example/api/repo/top?day=2026-11-22&n=1000");
    await cache.put(top, Response.json([{ name: "honda-dealership/sponsor-11", stars: 200011 }], { headers: { [WRITTEN_AT]: String(deps().now) } }));
    const page = await (await open("/repo/inspector-spacetime/constables")).text();
    expect(page).toContain('<meta name="robots" content="noindex">');
    expect(page).not.toContain('rel="canonical"');
    expect(page).toContain('<li><a href="/repo/honda-dealership/sponsor-11">');
    expect(page).toContain('<li><a href="https://github.com/honda-dealership/sponsor-10" rel="nofollow">');
    expect(page).not.toContain('href="/repo/honda-dealership/sponsor-10"');
  });

  test("moves an address in another case to GitHub's name, so a repo has one page", async () => {
    const reply = await open("/repo/Inspector-Spacetime/CONSTABLES");
    expect(reply.status).toBe(301);
    expect(reply.headers.get("Location")).toBe("https://stard.example/repo/inspector-spacetime/constables");
  });

  test("moves a repo's old name to its new one, as GitHub did facebook/react", async () => {
    const reply = await open("/repo/greendale/old-dreamatorium");
    expect(reply.status).toBe(301);
    expect(reply.headers.get("Location")).toBe("https://stard.example/repo/greendale/dreamatorium");
  });

  test("of a repo GitHub doesn't have is a 404 that asks not to be indexed", async () => {
    const reply = await open("/repo/greendale/no-such-repo");
    expect(reply.status).toBe(404);
    expect(await reply.text()).toContain('<meta name="robots" content="noindex">');
  });
});

test.each(["/repo/inspector-spacetime/constables", "/repo"])("%s isn't kept when GitHub can't be reached, so the next visitor gets a real page", async (path) => {
  vi.stubGlobal("fetch", unreachable);
  expect((await open(path)).status).toBe(502);
  await Promise.all(pending);
  expect([...cache.entries.keys()].filter((key) => key.includes("/repo"))).toEqual([]);
});

test("the list names the most-starred repos, most first", async () => {
  const page = await (await open("/repo")).text();
  expect(page.indexOf("honda-dealership/sponsor-11")).toBeLessThan(page.indexOf("hawthorne-wipes/sponsor-0"));
  expect(page).toContain("★ 200,011");
});

test("the list ranks the repos it knows the health of by stars gained, with a line of their weekly stars", async () => {
  const page = await (await open("/repo")).text();
  expect(page).toContain('id="growing"');
  expect(page).toContain("+114");
  expect(page).toContain('<svg class="spark"');
  expect(page).toContain('"@type":"ItemList"');
});

test("the sitemap names the list and every repo on it, at the site's address", async () => {
  const reply = await open("/repo/sitemap.xml");
  const xml = await reply.text();
  expect(reply.headers.get("Content-Type")).toContain("application/xml");
  expect(xml).toContain("<loc>https://stard.armanckeser.com/repo</loc>");
  expect(xml.match(/<loc>/g)).toHaveLength(1 + 25);
});

describe("with the static site", () => {
  // The frame as the build draws it: for made-up names, with a place for the tags and one for the words.
  const frame = `<html data-drawn-at="/repo/stard-owner/stard-name"><head><!--stard:head--></head><body><nav class="side">Guides</nav><main><div data-content=""><!--stard:body--></div></main></body></html>`;
  // Before the repo pages joined the app, a page had none of the code that draws the charts.
  const oldFrame = frame.replace(' data-content=""', "");
  const site = (files: Record<string, string>) => async (address: Request | URL) => ((address as URL).pathname in files ? new Response(files[(address as URL).pathname], { headers: { "Content-Type": "text/html" } }) : new Response("404", { status: 404 }));
  const at = async (path: string, files: Record<string, string>) => (await repoPages(new URL(path, "https://stard.example"), { ...deps(), site: site(files) }))!;
  const FRAME = "/repo/_frame/index.html";
  const CONSTABLES = "/repo/inspector-spacetime/constables";

  test("a repo built with the site is served as built, without asking GitHub", async () => {
    const asked = vi.fn(fakeGitHub);
    vi.stubGlobal("fetch", asked);
    const reply = await at(CONSTABLES, { [`${CONSTABLES}.html`]: "<h1>built</h1>" });
    expect(await reply.text()).toBe("<h1>built</h1>");
    expect(asked).not.toHaveBeenCalled();
  });

  test("the most-starred list comes from the site's build, without searching GitHub for the list", async () => {
    const asked = vi.fn(fakeGitHub);
    vi.stubGlobal("fetch", asked);
    const top = JSON.stringify([{ name: "honda-dealership/sponsor-11", stars: 200011 }]);
    expect(await (await at(CONSTABLES, { "/repo/top.json": top })).text()).toContain('<li><a href="/repo/honda-dealership/sponsor-11">');
    expect(asked.mock.calls.some(([, init]) => String(init?.body).includes("stars:>=10000"))).toBe(false);
  });

  test.each(["[]", "not JSON"])("the most-starred list is read from GitHub when the build's is %s", async (top) => {
    expect(await (await at("/repo/honda-dealership/sponsor-11", { "/repo/top.json": top })).text()).toContain("number 1 of the most-starred repos");
  });

  test("a repo the build has no page for fills the frame: its tags, its words, its names, and its numbers for the browser", async () => {
    const page = await (await at(CONSTABLES, { [FRAME]: frame })).text();
    expect(page).toContain('<nav class="side">Guides</nav>');
    expect(page).toContain("<title>constables star history, health score and similar repos</title>");
    expect(page).toContain("<h1>inspector-spacetime/constables</h1>");
    expect(page).toContain('data-drawn-at="/repo/inspector-spacetime/constables"');
    expect(page).not.toMatch(/<!--stard:|stard-owner|stard-name/);
    const numbers = JSON.parse(/<script type="application\/json">(.*?)<\/script>/s.exec(page)![1]);
    expect(numbers.health.weeks.slice(-4)).toEqual([27, 28, 29, 30]);
    // Its health is there from the start.
    expect(page).toContain('<span class="badge alive">Alive</span>');
    // Drawing them here takes more time than the Worker may use.
    expect(page).not.toContain("<svg");
  });

  test("a frame without the app gets the whole page, charts and all", async () => {
    const page = await (await at(CONSTABLES, { [FRAME]: oldFrame })).text();
    expect(page).toContain("+114 stars in the last 4 weeks");
    expect(page).not.toContain("data-repo-numbers");
  });

  test("a repo's kept numbers go into the site's newest frame, since each build names other scripts", async () => {
    await at(CONSTABLES, { [FRAME]: frame });
    await Promise.all(pending);
    const anHourLater = { ...deps(), now: deps().now + 3600_000, site: site({ [FRAME]: frame.replace("Guides", "Guides, newer build") }) };
    vi.stubGlobal("fetch", unreachable);
    const page = await (await repoPages(new URL(CONSTABLES, "https://stard.example"), anHourLater))!.text();
    expect(page).toContain("Guides, newer build");
    expect(page).toContain("<h1>inspector-spacetime/constables</h1>");
  });

  test("the list is served as built, and filled in where the build had no numbers for it", async () => {
    expect(await (await at("/repo", { "/repo.html": "<h1>built list</h1>" })).text()).toBe("<h1>built list</h1>");
    cache = new MemoryCache();
    const page = await (await at("/repo", { "/repo.html": frame })).text();
    expect(page).toContain("<h1>The most-starred repos on GitHub</h1>");
    expect(page).not.toContain("<!--stard:");
  });
});

test("leaves any other /repo address to the site", async () => {
  expect(await repoPages(new URL("https://stard.example/repos"), deps())).toBeNull();
});

describe("clip", () => {
  test("cuts a long description at a word, under the limit, with an ellipsis", () => {
    const out = clip("word ".repeat(60), 160);
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith("word…")).toBe(true);
    expect(clip("short", 160)).toBe("short");
  });
});
