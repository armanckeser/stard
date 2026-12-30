import { escapeXml } from "../../server/cards.ts";
import { FRAME_BODY, FRAME_HEAD, FRAME_NAME, FRAME_OWNER, REPO_DATA, headTags, type PageHead } from "../../server/page-head.ts";
import { CONTENT } from "../../server/previews.ts";
import type { FactsNode } from "../../server/repo-health.ts";
import { REPO_PAGE_CSS, listView, repoHead, repoIntro, repoNumbers, repoPageData, type RepoPageData, type Row, type TopRepo } from "../../server/repo-view.ts";
import { SITE_ORIGIN } from "../../server/site.ts";
import { factsFor, gql, readFacts, type FactsStore } from "./battle.ts";
import { DAY, HOUR, MINUTE, cacheKeyFor, readThrough, type CacheDeps } from "./edge-cache.ts";
import { healthFor, type HealthStore } from "./repo-health.ts";

// A page for each public repo, for people who search a repo's stars: its star history,
// a year of activity, Stard's health score, and the card the repo is in Stard. The build draws the
// most-starred repos' pages and the list. For any other repo this reads the numbers and puts them, with
// the page's words and tags, into the frame the build drew; the browser draws the charts from them.
//
//   /repo                    the most-starred repos: most stars, fastest growing, quietest
//   /repo/<owner>/<name>     one repo's page
//   /repo/sitemap.xml        the list's pages, for search engines

export const REPO_PAGE_PATH = /^\/repo(?:\/([\w.-]{1,39})\/([\w.-]{1,100}))?\/?$/;
export const REPO_SITEMAP_PATH = /^\/repo\/sitemap\.xml$/;

/** How many of the most-starred repos are indexed, linked from "Repos like" and named in the sitemap: GitHub search's most. */
export const TOP_COUNT = 1000;
/** How many of them the /repo list shows: each row fills in its health, the list's dearest work. */
export const LIST_COUNT = 100;
const TOP_QUERY = "stars:>=10000 sort:stars-desc";
const SEARCH_PAGE = 100;
// Reading a repo again asks GitHub twice, so a data center keeps its numbers a week and
// serves them up to a month while it reads new ones.
const NUMBERS_LIFETIME = { fresh: 7 * DAY, keep: 30 * DAY };
// The list fills in a few repos' health each time it's drawn, so it's drawn again sooner.
const LIST_LIFETIME = { fresh: HOUR, keep: 7 * DAY };
// A page names the scripts of the build it came from, and the next build has others, so neither the
// edge nor a browser keeps a finished page for long. Only the numbers are kept.
const PAGE_HOLD = 5 * MINUTE;
const FILE_LIFETIME = { fresh: PAGE_HOLD, keep: PAGE_HOLD };
// Each repo filled in costs 2 subrequests, plus one facts query per 4 repos.
const FILL_PER_LIST = 4;

/** `site` reads a file from the static site: the frame page and the repo pages built ahead of time. */
export type RepoPageDeps = CacheDeps & { token: string; facts?: FactsStore; health?: HealthStore; site?: (path: string) => Promise<Response> };

/** The page the build drew with places for a repo's tags and content (src/server.ts). */
export const FRAME_PATH = "/repo/_frame/index.html";
/** The list as the build drew it; with no numbers to draw it from, it has the same places as the frame. */
const LIST_PATH = "/repo.html";
/** The most-starred repos as the site's daily build read them. */
export const TOP_PATH = "/repo/top.json";

/** The most-starred repos, as GitHub's search ranks them now. */
export async function readTopRepos(token: string): Promise<TopRepo[]> {
  const repos: TopRepo[] = [];
  let after: string | null = null;
  // GitHub search answers 100 a page, up to 1,000 in all.
  while (repos.length < TOP_COUNT) {
    const found: { b0: { nodes: ({ nameWithOwner?: string; stargazerCount?: number } | null)[]; pageInfo?: { hasNextPage: boolean; endCursor: string | null } } | null } = await gql(
      token,
      `query { b0: search(query: ${JSON.stringify(TOP_QUERY)}, type: REPOSITORY, first: ${SEARCH_PAGE}${after ? `, after: ${JSON.stringify(after)}` : ""}) { nodes { ... on Repository { nameWithOwner stargazerCount } } pageInfo { hasNextPage endCursor } } }`,
    );
    repos.push(...(found.b0?.nodes ?? []).flatMap((node) => (node?.nameWithOwner ? [{ name: node.nameWithOwner, stars: node.stargazerCount ?? null }] : [])));
    after = found.b0?.pageInfo?.hasNextPage ? (found.b0.pageInfo.endCursor ?? null) : null;
    if (!after) break;
  }
  return repos.slice(0, TOP_COUNT);
}

async function builtTopRepos(deps: RepoPageDeps): Promise<TopRepo[]> {
  const reply = await deps.site?.(TOP_PATH).catch(() => null);
  return reply?.ok ? ((await reply.json().catch(() => [])) as TopRepo[]) : [];
}

/**
 * The most-starred repos, read once a day per data center. The site's build has them; GitHub is asked
 * only when the build has none, since its ten searches run one after another for over 30 seconds.
 */
async function topRepos(origin: string, deps: RepoPageDeps): Promise<TopRepo[]> {
  const day = new Date(deps.now).toISOString().slice(0, 10);
  const key = new Request(new URL(`/api/repo/top?day=${day}&n=${TOP_COUNT}`, origin));
  const reply = await readThrough(
    key,
    async () => {
      try {
        const built = await builtTopRepos(deps);
        return Response.json(built.length > 0 ? built : await readTopRepos(deps.token));
      } catch (error) {
        console.error(error);
        return new Response("[]", { status: 502, headers: { "Cache-Control": "no-store" } });
      }
    },
    { fresh: DAY, keep: 2 * DAY },
    deps,
  );
  return reply.ok ? ((await reply.json()) as TopRepo[]) : [];
}

// The bare page's own frame, for when the site's frame page can't be read.
const BARE_STYLE = `
:root{color-scheme:dark;--bg:#0e1418;--panel:#131b20;--ink:#f2f0eb;--soft:#8b949e;--line:rgba(255,255,255,.09);--accent:#f5c84b;--gold:#f5c84b;--good:oklch(.72 .19 163);--warn:oklch(.8 .15 85);--bad:oklch(.65 .2 25)}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "Space Grotesk",system-ui,sans-serif}
a{color:var(--accent)}
main{max-width:1040px;margin:0 auto;padding:20px 16px 56px}
header{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:24px;font-size:15px}
header a{color:var(--ink);text-decoration:none;font-weight:700}
h1{font-size:clamp(28px,6vw,44px);line-height:1.1;letter-spacing:-1px;margin:0 0 8px;overflow-wrap:anywhere}
h2{font-size:20px;margin:36px 0 12px}
`;

const PAGE_HEADERS = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": `public, max-age=${PAGE_HOLD / 1000}` };

/** A page of the static site, or undefined when it has none at `path`. */
async function siteFile(path: string, origin: string, deps: RepoPageDeps): Promise<string | undefined> {
  const { site } = deps;
  if (!site) return undefined;
  const file = await readThrough(cacheKeyFor(new URL(path, origin), false), () => site(path), FILE_LIFETIME, deps).catch(() => undefined);
  return file?.ok && (file.headers.get("Content-Type") ?? "").includes("text/html") ? file.text() : undefined;
}

type Drawing = { head: PageHead; body: string; status?: number };

/** `draw`'s page in `frame`, or a bare page when the site's frame can't be read. */
function framed(frame: string | undefined, draw: (browserDraws: boolean) => Drawing, repo = ""): Response {
  const [owner, name] = repo.split("/");
  const site = frame?.includes(FRAME_HEAD) && frame.includes(FRAME_BODY) ? frame : undefined;
  // Only a page of the app has the code that draws the charts.
  const { head, body, status = 200 } = draw(!!site?.includes(CONTENT));
  const page = site
    ? site.replaceAll(FRAME_OWNER, owner).replaceAll(FRAME_NAME, name ?? "").replace(FRAME_HEAD, () => headTags(head)).replace(FRAME_BODY, () => body)
    : `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${headTags(head)}
<link rel="icon" href="/favicon.svg"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;700&display=swap">
<style>${BARE_STYLE}${REPO_PAGE_CSS}</style></head><body><main><header><a href="/">★ stard</a><a href="/repo">Most-starred repos</a></header>${body}</main></body></html>`;
  return new Response(page, { status, headers: PAGE_HEADERS });
}

/** The kept facts and health of `repos`, with up to FILL_PER_LIST of those missing read from GitHub. */
async function rowsOf(repos: TopRepo[], deps: RepoPageDeps): Promise<Row[]> {
  const names = repos.map((repo) => repo.name);
  const [keptFacts, keptHealth] = await Promise.all([
    deps.facts ? deps.facts.read(names).catch(() => []) : [],
    deps.health ? deps.health.read(names).catch(() => []) : [],
  ]);
  const nodes = new Map(keptFacts.map(({ node }) => [node.nameWithOwner.toLowerCase(), node]));
  const healths = new Map(keptHealth.map(({ name, health }) => [name, health]));
  const missing = names.filter((name) => !nodes.has(name.toLowerCase()) || !healths.has(name.toLowerCase())).slice(0, FILL_PER_LIST);
  if (missing.length > 0) {
    const read = await factsFor(deps.token, missing, deps.now, deps.facts).catch(() => [] as FactsNode[]);
    await Promise.all(
      read.map(async (node) => {
        nodes.set(node.nameWithOwner.toLowerCase(), node);
        const health = await healthFor(deps.token, node, deps.now, deps.health).catch(() => undefined);
        if (health) healths.set(node.nameWithOwner.toLowerCase(), health);
      }),
    );
  }
  return repos.map((repo) => ({ name: repo.name, stars: repo.stars ?? 0, node: nodes.get(repo.name.toLowerCase()), health: healths.get(repo.name.toLowerCase()) }));
}

async function listPage(origin: string, deps: RepoPageDeps): Promise<Response> {
  const built = await siteFile(LIST_PATH, origin, deps);
  if (built && !built.includes(FRAME_BODY)) return new Response(built, { headers: PAGE_HEADERS });
  const kept = await readThrough(
    new Request(new URL("/api/repo/list", origin)),
    async () => {
      const repos = (await topRepos(origin, deps)).slice(0, LIST_COUNT);
      if (repos.length === 0) throw new Error("GitHub named no repos.");
      return Response.json(listView(repos, await rowsOf(repos, deps), deps.now));
    },
    LIST_LIFETIME,
    deps,
  );
  const drawing = (await kept.json()) as Drawing;
  return framed(built ?? (await siteFile(FRAME_PATH, origin, deps)), () => drawing);
}

/** What is known of an address: the repo's numbers, the name it goes by now, or that GitHub has no such repo. */
type Known = { data: RepoPageData } | { moved: string } | { missing: true };

async function readRepo(asked: string, origin: string, deps: RepoPageDeps): Promise<Known> {
  let [node] = await factsFor(deps.token, [asked], deps.now, deps.facts);
  // GitHub answers a moved repo (facebook/react is now react/react) under its new name, which factsFor doesn't match.
  if (!node) [node] = await readFacts(deps.token, [asked]);
  if (!node) return { missing: true };
  if (node.nameWithOwner !== asked) return { moved: node.nameWithOwner };
  const [health, top] = await Promise.all([healthFor(deps.token, node, deps.now, deps.health), topRepos(origin, deps)]);
  return { data: repoPageData(node, health, top, deps.now) };
}

const missingRepo = (asked: string): Drawing => ({
  head: { title: "Repo not found · Stard", description: "GitHub has no public repo by that name.", path: null, og: { "og:type": "website", "og:title": "Repo not found · Stard" } },
  body: `<h1>No public repo called ${escapeXml(asked)}</h1><p><a href="/repo">Most-starred repos</a></p>`,
  status: 404,
});

const repoDrawing = (data: RepoPageData, browserDraws: boolean): Drawing => ({
  head: repoHead(data),
  body: repoIntro(data) + (browserDraws ? `<script type="application/json" ${REPO_DATA}>${JSON.stringify(data).replace(/</g, "\\u003c")}</script>` : repoNumbers(data)),
});

async function repoPage(asked: string, origin: string, deps: RepoPageDeps): Promise<Response> {
  const built = await siteFile(`/repo/${asked}.html`, origin, deps);
  if (built) return new Response(built, { headers: PAGE_HEADERS });
  const [kept, frame] = await Promise.all([
    readThrough(
      cacheKeyFor(new URL(`/api/repo/numbers?repo=${encodeURIComponent(asked)}`, origin), false),
      async () => {
        const known = await readRepo(asked, origin, deps);
        return Response.json(known, { status: "missing" in known ? 404 : 200 });
      },
      NUMBERS_LIFETIME,
      deps,
    ),
    siteFile(FRAME_PATH, origin, deps),
  ]);
  const known = (await kept.json()) as Known;
  if ("moved" in known) return Response.redirect(`${origin}/repo/${known.moved}`, 301);
  return framed(frame, (browserDraws) => ("data" in known ? repoDrawing(known.data, browserDraws) : missingRepo(asked)), asked);
}

async function sitemap(origin: string, deps: RepoPageDeps): Promise<Response> {
  const repos = await topRepos(origin, deps);
  const urls = ["/repo", ...repos.map((repo) => `/repo/${repo.name}`)].map((path) => `<url><loc>${SITE_ORIGIN}${escapeXml(path)}</loc></url>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`, {
    status: repos.length ? 200 : 502,
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": repos.length ? "public, max-age=3600" : "no-store" },
  });
}

/** The answer for a GET under /repo, or null when the path isn't one of these pages. */
export async function repoPages(url: URL, deps: RepoPageDeps): Promise<Response | null> {
  if (REPO_SITEMAP_PATH.test(url.pathname)) return sitemap(url.origin, deps);
  const match = REPO_PAGE_PATH.exec(url.pathname);
  if (!match) return null;
  const [, owner, name] = match;
  try {
    return owner ? await repoPage(`${owner}/${name}`, url.origin, deps) : await listPage(url.origin, deps);
  } catch (error) {
    console.error(error);
    return new Response("GitHub didn't answer. Try again shortly.", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
