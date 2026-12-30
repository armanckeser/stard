import { fighterFor } from "./battle.ts";
import { cardPicture, escapeXml } from "./cards.ts";
import { creatureRecipe } from "./creature-recipe.ts";
import { REPO_DATA, type PageHead } from "./page-head.ts";
import { activityCharts, count, dateOf, recentStars, REPO_HEALTH_CSS, repoHealthEmbed, scoreOf, sparkline, starHistoryChart, stateOf, toFacts, type FactsNode, type RepoHealth } from "./repo-health.ts";
import { ABILITIES } from "./run/abilities.ts";
import { priceOf, type RunFighter } from "./run/rules.ts";
import { setsOf } from "./run/sets.ts";
import { cardFor, type CardFacts } from "./run/stats.ts";
import { SITE_ORIGIN } from "./site.ts";

// A public repo's page (/repo/<owner>/<name>) and the list of the most-starred (/repo), as HTML. The
// build draws the most-starred ahead of time (src/content/repos.ts). For any other repo the Worker
// writes the words and the numbers (worker/src/repo-page.ts), and the browser draws the charts and the
// card from them (src/components/repo-page.tsx): drawing takes more time than the Worker may use.

export type TopRepo = { name: string; stars: number | null };

/** What the build draws its repo pages from (scripts/repo-pages-data.ts). */
export type RepoPagesData = { builtAt: number; top: TopRepo[]; repos: { node: FactsNode; health: RepoHealth }[] };

const DAY = 24 * 3600 * 1000;
const NEIGHBOURS = 12;
// The app's font, then the bare page's (worker/src/repo-page.ts).
const FONT = "'Space Grotesk Variable','Space Grotesk',sans-serif";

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

/** The styles of a repo page and of the list. */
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
.alike{list-style:none;padding:0;columns:2;column-gap:40px}
@media (max-width:760px){.alike{columns:1}}
.alike li{margin:0;padding:10px 0;border-top:1px solid var(--line);break-inside:avoid}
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

const headOf = ({ title, description, path, data }: { title: string; description: string; path: string | null; data: object }): PageHead => ({
  title, description, path,
  og: { "og:type": "website", "og:title": title, "og:description": description, "og:image": `${SITE_ORIGIN}/og.jpg` },
  jsonLd: [JSON.stringify(data)],
});

const repoLink = (name: string) => `<a href="/repo/${escapeXml(name)}">${escapeXml(name)}</a>`;

function topList(repos: TopRepo[]): string {
  return `<ul class="grid">${repos.map((repo) => `<li>${repoLink(repo.name)}${repo.stars === null ? "" : ` <span class="muted">★ ${count(repo.stars)}</span>`}</li>`).join("")}</ul>`;
}

/** A repo of the list, with what is known of it. */
export type Row = { name: string; stars: number; node?: FactsNode; health?: RepoHealth };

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

/** The list of the most-starred repos: the fastest growing, the quietest, and all of them. */
export function listView(repos: TopRepo[], rows: Row[], now: number): { head: PageHead; body: string } {
  const known = rows.filter((row) => row.health);
  const growing = [...known].sort((a, b) => recentStars(b.health!) - recentStars(a.health!)).slice(0, 20);
  const quiet = [...known].sort((a, b) => daysSince(b.health!.lastCommit, now) - daysSince(a.health!.lastCommit, now)).slice(0, 20);
  const body =
    `<h1>The most-starred repos on GitHub</h1>` +
    `<nav class="tabs"><a href="#most">Most stars</a><a href="#growing">Fastest growing</a><a href="#quiet">Quietest big repos</a></nav>` +
    (growing.length
      ? `<h2 id="growing">Fastest growing: stars gained in the last 4 weeks</h2>${rankTable(growing, (row) => `+${count(recentStars(row.health!))}`, "4 weeks")}` +
        `<h2 id="quiet">Quietest big repos: longest since a commit</h2>${rankTable(quiet, (row) => (row.node?.isArchived ? "archived" : dateOf(row.health!.lastCommit)), "Last commit")}`
      : "") +
    `<h2 id="most">Most stars</h2>${rankTable(rows, (row) => `★ ${count(row.stars)}`, "Stars")}`;
  const data = { "@context": "https://schema.org", "@type": "ItemList", name: "The most-starred repos on GitHub", itemListElement: repos.map((repo, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_ORIGIN}/repo/${repo.name}`, name: repo.name })) };
  return { head: headOf({ title: "The most-starred GitHub repos · Stard", description: `The ${repos.length} most-starred repos on GitHub, with stars gained per week, the fastest growing and the quietest, and each one's health score.`, path: "/repo", data }), body };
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
    `</dl>` +
    `<div class="cta"><a class="btn main" href="/run">Play with your stars</a><a class="btn star" href="https://github.com/armanckeser/stard">★ Star stard on GitHub</a><a class="btn" href="https://github.com/${escapeXml(node.nameWithOwner)}">Open ${escapeXml(node.nameWithOwner.split("/")[1])} on GitHub</a></div></div>`
  );
}

/** What one repo's page is drawn from. Plain JSON, so it can be sent to the browser. */
export type RepoPageData = {
  node: FactsNode;
  health: RepoHealth;
  /** When the numbers were read, in milliseconds since the epoch. */
  now: number;
  /** Its place among the most-starred repos, from 1; null when it has none. */
  rank: number | null;
  /** The repos next to it in that order. */
  others: TopRepo[];
  indexed: boolean;
  /** The repos like it that have an indexed page here. */
  linked: string[];
};

export function repoPageData(node: FactsNode, health: RepoHealth, top: TopRepo[], now: number, indexed: Indexed = indexedOf(top.map((repo) => repo.name))): RepoPageData {
  const at = top.findIndex((repo) => repo.name.toLowerCase() === node.nameWithOwner.toLowerCase());
  const from = Math.max(0, at - NEIGHBOURS / 2);
  return {
    node, health, now,
    rank: at < 0 ? null : at + 1,
    others: top.filter((_, i) => i !== at).slice(from, from + NEIGHBOURS),
    indexed: indexed(node.nameWithOwner),
    linked: health.related.map((repo) => repo.name).filter(indexed),
  };
}

/** The top of a repo's page: its name, stars and facts. */
export function repoIntro({ node, rank }: RepoPageData): string {
  return (
    `<h1>${escapeXml(node.nameWithOwner)}</h1>` +
    `<p class="lead">★ ${count(node.stargazerCount)} stars on GitHub${rank === null ? "" : `, number ${rank} of the most-starred repos`}.</p>` +
    (node.description ? `<p class="muted">${escapeXml(node.description)}</p>` : "") +
    `<ul class="facts"><li><b>${count(node.forkCount)}</b> forks</li><li><b>${count(node.openIssues.totalCount)}</b> open issues</li><li><b>${count(node.mentionableUsers.totalCount)}</b> contributors</li>` +
    `<li>${escapeXml(node.primaryLanguage?.name ?? "No main language")}</li><li>Last push <b>${dateOf(node.pushedAt)}</b></li><li>Created ${dateOf(node.createdAt)}</li></ul>`
  );
}

const layout = (main: string, side: string) => `<div class="layout"><div>${main}</div><aside>${side}</aside></div>`;

/** What the Worker sends in place of `repoNumbers`: the health, which costs it little, and the numbers for the browser to draw the rest from. */
export const repoNumbersToDraw = (data: RepoPageData): string =>
  `<div ${REPO_DATA}>${layout(repoHealthEmbed(data), "")}<script type="application/json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script></div>`;

/** The rest of a repo's page: health, star history, a year of activity, repos like it, and its card. */
export function repoNumbers({ node, health, now, others, linked }: RepoPageData): string {
  const name = node.nameWithOwner.split("/")[1];
  const topic = node.repositoryTopics.nodes[0]?.topic.name;
  const like = health.related.map(
    (repo) =>
      `<li>${linked.includes(repo.name) ? repoLink(repo.name) : `<a href="https://github.com/${escapeXml(repo.name)}" rel="nofollow">${escapeXml(repo.name)}</a>`} <span class="muted">★ ${count(repo.stars)}</span>${repo.description ? `<p>${escapeXml(repo.description.slice(0, 140))}</p>` : ""}</li>`,
  );
  return (
    layout(
      repoHealthEmbed({ node, health, now }) +
        `<h2>Star history</h2><div class="panel">${starHistoryChart(health)}</div>` +
        `<h2>The past year</h2><div class="panel">${activityCharts(health)}</div>` +
        (like.length ? `<h2>Repos like ${escapeXml(name)}${topic ? ` on ${escapeXml(topic)}` : ""}</h2><ul class="alike">${like.join("")}</ul>` : ""),
      cardPanel(node, now),
    ) +
    (others.length ? `<h2>More of the most-starred repos</h2>${topList(others)}` : "")
  );
}

/** What search engines and link previews read about a repo's page. */
export function repoHead({ node, health, now, indexed }: RepoPageData): PageHead {
  const full = node.nameWithOwner;
  const name = full.split("/")[1];
  const score = scoreOf(node, health);
  // Search shows GitHub's own result beside this one, so the title and description lead with what GitHub doesn't show.
  // Search results cut a description past about 160 characters, so GitHub's own text gets what room is left.
  const facts = `${full} star history (${count(node.stargazerCount)} stars), a health score of ${score.score.toFixed(1)}/10 (${stateOf(node, health, now)}), a year of commits and releases, and similar repos.`;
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
  return headOf({ title, description, path: indexed ? `/repo/${full}` : null, data });
}

/** The text cut at the last word that fits in `max` characters, with an ellipsis when cut. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, "")}…`;
}
