import { fighterFor } from "../../server/battle.ts";
import { cardPicture, escapeXml } from "../../server/cards.ts";
import { creatureRecipe } from "../../server/creature-recipe.ts";
import { ABILITIES } from "../../server/run/abilities.ts";
import { priceOf, type RunFighter } from "../../server/run/rules.ts";
import { cardFor, type CardFacts } from "../../server/run/stats.ts";
import { FRAME_BODY, FRAME_HEAD, headTags, type PageHead } from "../../server/page-head.ts";
import { SITE_ORIGIN } from "../../server/site.ts";
import { factsFor, gql, readFacts, toFacts, type FactsStore } from "./battle.ts";
import { DAY, HOUR, cacheKeyFor, readThrough, type CacheDeps } from "./edge-cache.ts";
import { setsOf } from "../../server/run/sets.ts";
import { activityCharts, count, dateOf, recentStars, REPO_HEALTH_CSS, repoHealthEmbed, scoreOf, sparkline, starHistoryChart, stateOf, type FactsNode, type RepoHealth } from "../../server/repo-health.ts";
import { healthFor, type HealthStore } from "./repo-health.ts";

// A page for each public repo, for people who search a repo's stars: its star history,
// a year of activity, Stard's health score, and the card the repo is in Stard. The most-starred
// repos are built with the site (site/src/pages/repo/) from the same views; the rest are drawn
// here as HTML, in the site's frame.
//
//   /repo                    the most-starred repos: most stars, fastest growing, quietest
//   /repo/<owner>/<name>     one repo's page
//   /repo/sitemap.xml        the list's pages, for search engines

export const REPO_PAGE_PATH = /^\/repo(?:\/([\w.-]{1,39})\/([\w.-]{1,100}))?\/?$/;
export const REPO_SITEMAP_PATH = /^\/repo\/sitemap\.xml$/;

/** How many of the most-starred repos are indexed, linked from "Repos like" and named in the sitemap: GitHub search's most. */
export const TOP_COUNT = 1000;
/** How many of them the /repo list shows: each row fills in its health, the list's dearest work. */
const LIST_COUNT = 100;
const TOP_QUERY = "stars:>=10000 sort:stars-desc";
const SEARCH_PAGE = 100;
// A page drawn again re-reads GitHub and redraws every chart, the Worker's dearest work, so a
// data center keeps each page a week and serves it up to a month while it draws a new one.
const PAGE_LIFETIME = { fresh: 7 * DAY, keep: 30 * DAY };
// The list fills in a few repos' health each time it's drawn, so it's drawn again sooner.
const LIST_LIFETIME = { fresh: HOUR, keep: 7 * DAY };
// Each repo filled in costs 2 subrequests, plus one facts query per 4 repos.
const FILL_PER_LIST = 4;
const NEIGHBOURS = 12;
const FONT = "Space Grotesk";

/** `site` reads a file from the static site: the frame page and the repo pages built ahead of time. */
export type RepoPageDeps = CacheDeps & { token: string; facts?: FactsStore; health?: HealthStore; site?: (path: string) => Promise<Response> };

/** The site's page with markers where a /repo page's head tags and content go (site/src/pages/repo/_frame.astro). */
export const FRAME_PATH = "/repo/_frame/index.html";

/** The most-starred repos as the site's daily build read them (site/src/pages/repo/top.json.ts). */
export const TOP_PATH = "/repo/top.json";

export type TopRepo = { name: string; stars: number | null };

/**
 * Whether a repo's page is indexed and linked from other repo pages: the pages the site builds and the
 * most-starred. Any other repo's page is drawn on request, asks not to be indexed, and sends its
 * "Repos like" links to GitHub, so a crawler can't walk all of GitHub through those links.
 */
export type Indexed = (name: string) => boolean;

export function indexedOf(names: string[]): Indexed {
  const known = new Set(names.map((name) => name.toLowerCase()));
  return (name) => known.has(name.toLowerCase());
}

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
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "${FONT}",system-ui,sans-serif}
a{color:var(--accent)}
main{max-width:1040px;margin:0 auto;padding:20px 16px 56px}
header{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:24px;font-size:15px}
header a{color:var(--ink);text-decoration:none;font-weight:700}
h1{font-size:clamp(28px,6vw,44px);line-height:1.1;letter-spacing:-1px;margin:0 0 8px;overflow-wrap:anywhere}
h2{font-size:20px;margin:36px 0 12px}
`;

/** What a repo page and the list draw, on the bare page and on the site (site/src/pages/repo/). */
export const REPO_PAGE_CSS = `
.lead{font-size:19px;margin:0 0 4px}
.muted{color:var(--soft)}
.facts{display:flex;flex-wrap:wrap;gap:6px 18px;margin:12px 0 0;padding:0;list-style:none;color:var(--soft);font-size:15px}
.facts b{color:var(--ink)}
.layout{display:grid;gap:28px;margin-top:24px}
@media (min-width:860px){.layout{grid-template-columns:1fr 272px;align-items:start}aside{position:sticky;top:16px}}
.panel{border:1px solid var(--line);border-radius:12px;padding:16px;background:var(--panel);margin-top:16px}
aside .panel:first-child{margin-top:0}
aside svg{display:block;margin:0 auto;max-width:100%;height:auto}
dl{display:grid;grid-template-columns:auto 1fr;gap:2px 14px;margin:12px 0 0;font-size:14px}
dt{color:var(--soft)}
dd{margin:0;font-weight:700}
.cta{display:grid;gap:8px;margin-top:14px}
.btn{display:block;text-align:center;padding:11px 16px;border-radius:8px;font-weight:700;text-decoration:none;border:1px solid var(--line);color:var(--ink)}
.btn.main{background:var(--good);border-color:transparent;color:#06140f}
.btn.star{background:var(--gold);border-color:transparent;color:#1a1405}
ol,ul{padding-left:20px}
li{margin:4px 0}
.alike{list-style:none;padding:0;display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
.alike li{margin:0;border:1px solid var(--line);border-radius:10px;padding:12px;background:var(--panel)}
.alike p{margin:4px 0 0;font-size:14px;color:var(--soft)}
.grid{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:4px 16px}
.tabs{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}
.tabs a{padding:6px 12px;border:1px solid var(--line);border-radius:99px;color:var(--ink);text-decoration:none;font-size:14px}
.rank{width:100%;border-collapse:collapse;font-size:15px}
.rank td,.rank th{padding:8px 6px;border-bottom:1px solid var(--line);text-align:left;vertical-align:middle}
.rank th{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--soft);font-weight:400}
.rank .n{text-align:right;white-space:nowrap}
.rank td:first-child{color:var(--soft);width:28px}
.rank a{overflow-wrap:anywhere}
@media (max-width:600px){.rank .wide{display:none}}
${REPO_HEALTH_CSS}`;

/** A page's head tags and its content, before a frame is put around them. */
export type RepoView = { title: string; description: string; path: string | null; data?: object; body: string };

export function viewHead(view: RepoView): PageHead {
  return {
    title: view.title,
    description: view.description,
    path: view.path,
    og: { "og:type": "website", "og:title": view.title, "og:description": view.description, "og:image": `${SITE_ORIGIN}/og.jpg` },
    jsonLd: view.data ? [JSON.stringify(view.data)] : [],
  };
}

/** The page in the site's frame (its sidebar and styles), or a bare page when the frame can't be read. */
async function page(view: RepoView, deps: RepoPageDeps): Promise<string> {
  const frame = deps.site ? await deps.site(FRAME_PATH).then((reply) => (reply.ok ? reply.text() : "")).catch(() => "") : "";
  if (frame.includes(FRAME_HEAD) && frame.includes(FRAME_BODY)) return frame.replace(FRAME_HEAD, () => headTags(viewHead(view))).replace(FRAME_BODY, () => view.body);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${headTags(viewHead(view))}
<link rel="icon" href="/favicon.svg"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;700&display=swap">
<style>${BARE_STYLE}${REPO_PAGE_CSS}</style></head><body><main><header><a href="/">★ stard</a><a href="/repo">Most-starred repos</a></header>${view.body}</main></body></html>`;
}

// A page drawn without GitHub's answer (a 502) is never kept.
function html(body: string, status: number): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": status === 502 ? "no-store" : "public, max-age=3600" } });
}

const repoLink = (name: string) => `<a href="/repo/${escapeXml(name)}">${escapeXml(name)}</a>`;

function topList(repos: TopRepo[]): string {
  return `<ul class="grid">${repos.map((repo) => `<li>${repoLink(repo.name)}${repo.stars === null ? "" : ` <span class="muted">★ ${count(repo.stars)}</span>`}</li>`).join("")}</ul>`;
}

type Row = { name: string; stars: number; node?: FactsNode; health?: RepoHealth };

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

function rankTable(rows: Row[], value: (row: Row) => string, valueTitle: string): string {
  const body = rows
    .map((row, i) => {
      const health = row.health;
      const score = row.node && health ? scoreOf(row.node, health).score.toFixed(1) : "";
      return `<tr><td>${i + 1}</td><td>${repoLink(row.name)}</td><td class="n">${value(row)}</td><td class="wide">${health ? sparkline(health.weeks, `Stars per week for ${row.name}`) : ""}</td><td class="n wide">${score}</td></tr>`;
    })
    .join("");
  return `<table class="rank"><thead><tr><th>#</th><th>Repo</th><th class="n">${valueTitle}</th><th class="wide">30 weeks</th><th class="n wide">Health</th></tr></thead><tbody>${body}</tbody></table>`;
}

const daysSince = (iso: string | null | undefined, now: number) => (iso ? Math.floor((now - Date.parse(iso)) / DAY) : Infinity);

async function indexPage(origin: string, deps: RepoPageDeps): Promise<Response> {
  const repos = (await topRepos(origin, deps)).slice(0, LIST_COUNT);
  const rows = await rowsOf(repos, deps);
  return html(await page(indexView(repos, rows, deps.now), deps), repos.length ? 200 : 502);
}

function indexView(repos: TopRepo[], rows: Row[], now: number): RepoView {
  const known = rows.filter((row) => row.health);
  const growing = [...known].sort((a, b) => recentStars(b.health!) - recentStars(a.health!)).slice(0, 20);
  const quiet = [...known].sort((a, b) => daysSince(b.health!.lastCommit, now) - daysSince(a.health!.lastCommit, now)).slice(0, 20);
  const body =
    `<h1>The most-starred repos on GitHub</h1>` +
    `<p class="lead">The ${repos.length} public repos with the most stars, as GitHub counts them today, with each one's stars per week and health score. Open a repo for the full page.</p>` +
    `<nav class="tabs"><a href="#most">Most stars</a><a href="#growing">Fastest growing</a><a href="#quiet">Quietest big repos</a></nav>` +
    (growing.length
      ? `<h2 id="growing">Fastest growing: stars gained in the last 4 weeks</h2>${rankTable(growing, (row) => `+${count(recentStars(row.health!))}`, "4 weeks")}` +
        `<h2 id="quiet">Quietest big repos: longest since a commit</h2>${rankTable(quiet, (row) => (row.node?.isArchived ? "archived" : dateOf(row.health!.lastCommit)), "Last commit")}`
      : "") +
    `<h2 id="most">Most stars</h2>${rankTable(rows, (row) => `★ ${count(row.stars)}`, "Stars")}`;
  const data = { "@context": "https://schema.org", "@type": "ItemList", name: "The most-starred repos on GitHub", itemListElement: repos.map((repo, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_ORIGIN}/repo/${repo.name}`, name: repo.name })) };
  return { title: "The most-starred GitHub repos · Stard", description: `The ${repos.length} most-starred repos on GitHub, with stars gained per week, the fastest growing and the quietest, and each one's health score.`, path: "/repo", body, data };
}

function cardPanel(node: FactsNode, now: number): string {
  const facts: CardFacts = { ...toFacts(node), topics: node.repositoryTopics.nodes.map((entry) => entry.topic.name) };
  const card = cardFor(facts, now);
  const fighter: RunFighter = { ...fighterFor(facts, "", now), hp: card.hp, attack: card.attack, defense: card.guard, speed: card.speed, shiny: card.shiny, card };
  const picture = { name: node.nameWithOwner.split("/")[1], cost: priceOf(card.rarity), sets: setsOf(card), creature: creatureRecipe(fighter) };
  const ability = ABILITIES.find((entry) => entry.id === card.ability);
  return (
    `<div class="panel">${cardPicture(picture, FONT)}` +
    `<dl><dt>Cost</dt><dd>${priceOf(card.rarity)} gold</dd><dt>HP</dt><dd>${card.hp}</dd><dt>Attack</dt><dd>${card.attack}</dd><dt>Guard</dt><dd>${card.guard}</dd><dt>Speed</dt><dd>${card.speed}</dd>` +
    `<dt>Range</dt><dd>${card.range === 3 ? "Hits from behind" : "Fights up close"}</dd>` +
    (ability ? `<dt>Ability</dt><dd>${escapeXml(ability.name)}: <span class="muted">${escapeXml(ability.text)}</span></dd>` : "") +
    `</dl><p class="muted" style="font-size:14px">Stard turns every repo you starred into a card like this one. Build a team from your stars and fight other developers' teams. No sign-in.</p>` +
    `<div class="cta"><a class="btn main" href="/run">Play a run with your stars</a><a class="btn star" href="https://github.com/armanckeser/stard">★ Star stard on GitHub</a><a class="btn" href="https://github.com/${escapeXml(node.nameWithOwner)}">Open ${escapeXml(node.nameWithOwner.split("/")[1])} on GitHub</a></div></div>`
  );
}

async function repoPage(owner: string, name: string, origin: string, deps: RepoPageDeps): Promise<Response> {
  let [node] = await factsFor(deps.token, [`${owner}/${name}`], deps.now, deps.facts);
  // GitHub answers a moved repo (facebook/react is now react/react) under its new name, which factsFor doesn't match.
  if (!node) [node] = await readFacts(deps.token, [`${owner}/${name}`]);
  if (!node) {
    const body = `<h1>No public repo called ${escapeXml(`${owner}/${name}`)}</h1><p>GitHub has no public repo by that name. <a href="/repo">See the most-starred repos</a>.</p>`;
    return html(await page({ title: "Repo not found · Stard", description: "GitHub has no public repo by that name.", path: null, body }, deps), 404);
  }
  if (node.nameWithOwner !== `${owner}/${name}`) return Response.redirect(`${origin}/repo/${node.nameWithOwner}`, 301);

  const [health, top] = await Promise.all([healthFor(deps.token, node, deps.now, deps.health), topRepos(origin, deps)]);
  return html(await page(repoView(node, health, top, deps.now), deps), 200);
}

/** One repo's page: its numbers, health, star history, a year of activity and its card. */
export function repoView(node: FactsNode, health: RepoHealth, top: TopRepo[], now: number, indexed: Indexed = indexedOf(top.map((repo) => repo.name))): RepoView {
  const name = node.nameWithOwner.split("/")[1];
  const at = top.findIndex((repo) => repo.name.toLowerCase() === node.nameWithOwner.toLowerCase());
  const others = top.filter((_, i) => i !== at).slice(Math.max(0, at - NEIGHBOURS / 2), Math.max(0, at - NEIGHBOURS / 2) + NEIGHBOURS);
  const full = node.nameWithOwner;
  const stars = count(node.stargazerCount);
  const score = scoreOf(node, health);
  const state = stateOf(node, health, now);
  const topic = node.repositoryTopics.nodes[0]?.topic.name;

  const body =
    `<h1>${escapeXml(full)}</h1>` +
    `<p class="lead">★ ${stars} stars on GitHub${at >= 0 ? `, number ${at + 1} of the most-starred repos` : ""}.</p>` +
    (node.description ? `<p class="muted">${escapeXml(node.description)}</p>` : "") +
    `<ul class="facts"><li><b>${count(node.forkCount)}</b> forks</li><li><b>${count(node.openIssues.totalCount)}</b> open issues</li><li><b>${count(node.mentionableUsers.totalCount)}</b> contributors</li>` +
    `<li>${escapeXml(node.primaryLanguage?.name ?? "No main language")}</li><li>Last push <b>${dateOf(node.pushedAt)}</b></li><li>Created ${dateOf(node.createdAt)}</li></ul>` +
    `<div class="layout"><div>` +
    repoHealthEmbed({ node, health, now: now }) +
    `<h2>Star history</h2><div class="panel">${starHistoryChart(health)}</div>` +
    `<h2>The past year</h2><div class="panel">${activityCharts(health)}</div>` +
    (health.related.length
      ? `<h2>Repos like ${escapeXml(name)}${topic ? ` on ${escapeXml(topic)}` : ""}</h2><ul class="alike">${health.related
          .map((repo) => `<li>${indexed(repo.name) ? repoLink(repo.name) : `<a href="https://github.com/${escapeXml(repo.name)}" rel="nofollow">${escapeXml(repo.name)}</a>`} <span class="muted">★ ${count(repo.stars)}</span>${repo.description ? `<p>${escapeXml(repo.description.slice(0, 140))}</p>` : ""}</li>`)
          .join("")}</ul>`
      : "") +
    `</div><aside>${cardPanel(node, now)}</aside></div>` +
    (others.length ? `<h2>More of the most-starred repos</h2>${topList(others)}` : "");

  // Search shows GitHub's own result beside this one, so the title and description lead with what GitHub doesn't show.
  // Search results cut a description past about 160 characters, so GitHub's own text gets what room is left.
  const facts = `${full} star history (${stars} stars), a health score of ${score.score.toFixed(1)}/10 (${state}), a year of commits and releases, and similar repos.`;
  const description = clip(node.description ? `${facts} ${node.description}` : facts, 160);
  const data = {
    "@context": "https://schema.org",
    "@type": "SoftwareSourceCode",
    name: full,
    codeRepository: `https://github.com/${full}`,
    url: `${SITE_ORIGIN}/repo/${full}`,
    ...(node.description ? { description: node.description } : {}),
    ...(node.primaryLanguage ? { programmingLanguage: node.primaryLanguage.name } : {}),
    ...(health.license ? { license: health.license.name } : {}),
    ...(node.createdAt ? { dateCreated: node.createdAt } : {}),
    ...(health.lastCommit ? { dateModified: health.lastCommit } : {}),
    interactionStatistic: { "@type": "InteractionCounter", interactionType: "https://schema.org/LikeAction", userInteractionCount: node.stargazerCount },
  };
  // Search results cut a title past about 60 characters: the first of these that fits.
  const title = [`${name} star history, health score and similar repos`, `${name} star history and health score · Stard`, `${name} star history and health score`, `${name} star history · Stard`]
    .find((option) => option.length <= 60) ?? `${name} star history`;
  return { title, description, path: indexed(full) ? `/repo/${full}` : null, body, data };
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
  // A repo's numbers change slowly: a page is drawn at most once a week per data center.
  return readThrough(
    cacheKeyFor(new URL(url.pathname, url.origin), false),
    async () => {
      try {
        // The most-starred repos are built ahead of time with the site (site/src/pages/repo/); the rest are drawn here.
        const built = owner && deps.site ? await deps.site(`/repo/${owner}/${name}/index.html`).catch(() => null) : null;
        if (built?.ok && (built.headers.get("Content-Type") ?? "").includes("text/html")) return html(await built.text(), 200);
        return owner ? await repoPage(owner, name, url.origin, deps) : await indexPage(url.origin, deps);
      } catch (error) {
        console.error(error);
        return new Response("GitHub didn't answer. Try again shortly.", { status: 502, headers: { "Cache-Control": "no-store" } });
      }
    },
    owner ? PAGE_LIFETIME : LIST_LIFETIME,
    deps,
  );
}

/** The text cut at the last word that fits in `max` characters, with an ellipsis when cut. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, "")}…`;
}
