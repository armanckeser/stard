// The /alternatives/ pages, from catalog.ts (which repo replaces what) and facts.json
// (GitHub's numbers, from refresh.ts). site/src/pages/alternatives/ draws each one in the
// site's layout; this file decides what each page says and ranks the picks.

import { DEAD, LICENSE_LABELS, LICENSE_WHY, LICENSED, PRODUCTS, type Pick as CatalogPick } from "./catalog.ts";
import type { Facts } from "./refresh.ts";
import FACTS from "./facts.json" with { type: "json" };
import { testedHtml, type Tested } from "./tested/render.ts";
import { datadog } from "./tested/datadog.ts";
import { minio } from "./tested/minio.ts";
import { escapeXml as esc } from "../../server/cards.ts";
import { sparkline } from "../../worker/src/repo-health.ts";
import { SITE_ORIGIN as SITE } from "../../server/site.ts";

/** The pages whose picks were installed and measured by hand, by product slug or dead repo. */
const TESTED: Record<string, Tested> = { datadog, "minio/minio": minio };

const YEAR = 365 * 86_400_000;
const OSI = new Set(["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "MPL-2.0", "GPL-2.0", "GPL-3.0", "LGPL-2.1", "LGPL-3.0", "AGPL-3.0", "EPL-2.0", "Unlicense", "0BSD"]);
const PERMISSIVE = new Set(["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "Unlicense", "0BSD"]);

type Row = CatalogPick & { facts: Facts };
// Search results cut titles past about 60 characters and descriptions past about 160.
const TITLE_MAX = 60;
const DESCRIPTION_MAX = 160;

/** The title with " · Stard" when that fits, else the bare title, else the shorter fallback. */
export function fit(title: string, shorter = title): string {
  for (const option of [`${title} · Stard`, title, `${shorter} · Stard`, shorter]) if (option.length <= TITLE_MAX) return option;
  return shorter;
}

/** The lead-in and as many names as fit in a description, ending in a full stop. */
export function upTo(lead: string, names: string[]): string {
  let out = "";
  for (const name of names) {
    const next = out ? `${out}, ${name}` : name;
    if (`${lead}${next}.`.length > DESCRIPTION_MAX) break;
    out = next;
  }
  return `${lead}${out || names[0]}.`;
}

type Page = { path: string; title: string; description: string; h1: string; answer: string; body: string; rows: Row[]; group: string; head: string };
type TestedPage = { path: string; rows: Row[]; group: string; h1: string; tested: Tested };

/** A page as the site draws it: its head tags, its JSON-LD, and the HTML under the layout's sidebar. */
export type AlternativesPage = { path: string; title: string; description: string; h1: string; ogTitle: string; group: string | null; jsonLd: string; html: string };

const count = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n));
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "never");
const slug = (repo: string) => repo.toLowerCase();

/** A repo still worth moving to: not archived, and pushed within the year before the data was read. */
export function isLive(facts: Facts | undefined, fetchedAt: string): facts is Facts {
  return Boolean(facts && !facts.archived && facts.pushedAt && Date.parse(fetchedAt) - Date.parse(facts.pushedAt) < YEAR);
}

/** The live picks, open-source licenses before source-available, then healthiest first, stars breaking ties. */
export function rank(picks: CatalogPick[], repos: Record<string, Facts>, fetchedAt: string): Row[] {
  return picks
    .flatMap((pick) => (isLive(repos[pick.repo], fetchedAt) ? [{ ...pick, facts: repos[pick.repo] }] : []))
    .sort((a, b) => Number(license(a.facts).osi === "no") - Number(license(b.facts).osi === "no") || b.facts.health - a.facts.health || b.facts.stars - a.facts.stars);
}

function license(facts: Facts): { label: string; osi: "yes" | "no" | "core" } {
  const known = LICENSE_LABELS[facts.name];
  if (known) return known;
  if (facts.spdx) return { label: facts.spdx, osi: OSI.has(facts.spdx) ? "yes" : "no" };
  return { label: "Not stated", osi: "no" };
}

const OSI_TEXT = { yes: "Yes", no: "No", core: "Core only" };
const band = (score: number) => (score >= 7 ? "good" : score >= 4 ? "fair" : "poor");
const SIGNALS: [string, string, number][] = [["commit_recency", "Recent commits", 30], ["issue_resolution", "Issues closed", 20], ["contributors", "Contributors", 20], ["star_velocity", "Star pace", 15], ["release_cadence", "Recent releases", 15]];
const QUIET = 182 * 86_400_000;
const time = (iso: string | null) => (iso ? Date.parse(iso) : 0);
/** Alive or quiet, as the /repo page says it: a push in the last six months is alive. */
const state = (facts: Facts, fetchedAt: string) => (facts.archived ? "archived" : Date.parse(fetchedAt) - time(facts.pushedAt) < QUIET ? "alive" : "quiet");
const STATE_TEXT = { alive: "Alive", quiet: "Quiet", archived: "Archived" };
const color = (facts: Facts) => (facts.language?.color && /^#[0-9a-f]{6}$/i.test(facts.language.color) ? facts.language.color : "#8b949e");
const lang = (facts: Facts) => (facts.language ? `<span class="lang"><i class="dot" style="background:${color(facts)}"></i>${esc(facts.language.name)}</span>` : `<span class="lang muted">No language</span>`);
const repoName = (name: string) => { const [owner, repo] = name.split("/"); return `<span class="owner">${esc(owner)}/</span>${esc(repo)}`; };
const licText = (lic: { label: string; osi: "yes" | "no" | "core" }) => `<span class="lic${lic.osi === "no" ? " flag" : ""}" title="OSI approved: ${OSI_TEXT[lic.osi]}">${esc(lic.label)}</span>`;
const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
/** Whether a pick runs on a server you own, from the platforms the catalog lists. */
const selfHost = (platforms: string) => (/self-host|own server|kubernetes/i.test(platforms) ? "Yes" : /library|command line|terminal|windows|macos|linux|desktop|editor|vs code/i.test(platforms) ? "Runs locally" : "No");

function table(rows: Row[]): string {
  const head: [string, boolean][] = [["#", false], ["Repo", false], ["Language", true], ["Stars", false], ["License", false], ["Health", false], ["Commits, 12 mo", true], ["Last push", false], ["Self-host", false]];
  const body = rows.map((row, i) => {
    const { facts } = row;
    const lic = license(facts);
    const commits = facts.commits ?? [];
    return `<tr><td class="n soft wide" data-v="${i + 1}">${i + 1}</td>` +
      `<th scope="row" data-v="${esc(facts.name.toLowerCase())}"><a href="/repo/${esc(facts.name)}">${esc(facts.name)}</a>${facts.description ? `<p>${esc(facts.description)}</p>` : ""}</th>` +
      `<td class="wide" data-v="${esc(facts.language?.name ?? "")}">${lang(facts)}</td>` +
      `<td class="n meta" data-v="${facts.stars}">★ ${count(facts.stars)}</td>` +
      `<td class="meta" data-v="${esc(lic.label)}">${licText(lic)}</td>` +
      `<td class="n hp" data-v="${facts.health}"><span class="pill hp ${band(facts.health)}">${facts.health.toFixed(1)}</span></td>` +
      `<td class="wide" data-v="${total(commits)}">${sparkline(commits, `${total(commits)} commits in 12 months`)}</td>` +
      `<td class="n soft meta" data-v="${time(facts.pushedAt)}">${day(facts.pushedAt)}</td>` +
      `<td class="meta" data-v="${selfHost(row.platforms)}">${selfHost(row.platforms)}</td></tr>`;
  });
  const ths = head.map(([label, wide], i) => `<th scope="col"${wide ? ` class="wide"` : ""}${i === 0 ? ` aria-sort="ascending"` : ""}><button type="button" data-col="${i}"${i === 0 ? ` data-dir="asc"` : ""}>${label}</button></th>`).join("");
  return `<div class="table"><table data-sort><thead><tr>${ths}</tr></thead><tbody>${body.join("")}</tbody></table></div>`;
}

// Sorts a table by the column whose header was clicked, on the cells' data-v values.
const SORT = `<script>document.querySelectorAll("table[data-sort]").forEach(function(t){var b=t.tBodies[0],h=t.querySelectorAll("thead button");h.forEach(function(btn){btn.addEventListener("click",function(){var i=+btn.dataset.col,dir=btn.dataset.dir==="desc"?"asc":btn.dataset.dir==="asc"?"desc":(i<2?"asc":"desc");h.forEach(function(x){delete x.dataset.dir;x.parentNode.removeAttribute("aria-sort")});btn.dataset.dir=dir;btn.parentNode.setAttribute("aria-sort",dir==="asc"?"ascending":"descending");var cell=function(r){return r.children[i].dataset.v};Array.from(b.rows).sort(function(x,y){var a=cell(x),c=cell(y),n=a!==""&&c!==""&&!isNaN(a)&&!isNaN(c)?a-c:a.localeCompare(c);return dir==="asc"?n:-n}).forEach(function(r){b.appendChild(r)})})})})</script>`;

/** The picks as cards, under a heading per job when the catalog groups them. */
function grouped(rows: Row[], fetchedAt: string): string {
  const groups = [...new Set(rows.map((row) => row.group ?? ""))];
  if (groups.length < 2) return cards(rows, rows, fetchedAt);
  return groups.map((group) => `<h3 class="group">${esc(group)}</h3>${cards(rows.filter((row) => (row.group ?? "") === group), rows, fetchedAt)}`).join("");
}

function cards(shown: Row[], rows: Row[], fetchedAt: string): string {
  return `<div class="picks">` + shown.map((row) => {
    const i = rows.indexOf(row);
    const { facts } = row;
    const lic = license(facts);
    const now = state(facts, fetchedAt);
    const parts = SIGNALS.map(([key, label, weight]) => { const value = facts.signals[key] ?? 0; return `<li><span>${label} <span class="muted">${weight}%</span></span><span class="meter"><i style="width:${value * 10}%"></i></span><b>${value.toFixed(1)}</b></li>`; }).join("");
    return `<article class="pick"><div class="body">` +
      `<div class="head"><span class="rank">${i + 1}</span><h3><a href="/repo/${esc(facts.name)}">${repoName(facts.name)}</a></h3></div>` +
      `<div class="facts">${lang(facts)}<span>★ <b>${count(facts.stars)}</b></span>${licText(lic)}<span>OSI approved: <b>${OSI_TEXT[lic.osi]}</b></span><span>Runs on <b>${esc(row.platforms)}</b></span></div>` +
      (facts.description ? `<p class="desc">${esc(facts.description)}</p>` : "") +
      (row.note ? `<p class="note">${esc(row.note)}</p>` : "") +
      `<section class="health" aria-label="Repo health"><div class="health-top"><div class="score ${facts.health >= 7 ? "good" : facts.health >= 4 ? "warn" : "bad"}"><b>${facts.health.toFixed(1)}</b><span>/10 health</span></div>` +
      `<div><span class="badge ${now}">${STATE_TEXT[now]}</span><p class="muted">Last push ${day(facts.pushedAt)}</p></div></div>` +
      `<ul class="parts" aria-label="Health signals, each out of 10">${parts}</ul></section>` +
      `<div class="actions"><a class="btn main" href="/repo/${esc(facts.name)}">Open in stard</a><a class="btn" href="https://github.com/${esc(facts.name)}">GitHub</a></div>` +
      `</div></article>`;
  }).join("") + `</div>`;
}

/** The paid product, dead repo or restrictive repo a page replaces, as the app shows a repo. */
function targetRow(facts: Facts, fetchedAt: string, extra: string): string {
  const now = state(facts, fetchedAt);
  return `<section class="target panel" aria-label="The repo this page replaces"><div class="what"><span class="label">Replacing</span><div class="name">${repoName(facts.name)}</div>` +
    (facts.description ? `<p class="desc">${esc(facts.description)}</p>` : "") +
    `<div class="meta">${lang(facts)}<span>★ <b>${count(facts.stars)}</b></span><span>Last push <b>${day(facts.pushedAt)}</b></span>${extra}</div></div>` +
    `<span class="badge ${now}">${STATE_TEXT[now]}</span></section>`;
}

function tiles(rows: Row[]): string {
  const healthiest = [...rows].sort((a, b) => b.facts.health - a.facts.health)[0];
  const biggest = [...rows].sort((a, b) => b.facts.stars - a.facts.stars)[0];
  const osi = rows.filter((row) => license(row.facts).osi !== "no").length;
  const short = (row: Row) => esc(row.facts.name.split("/")[1]);
  return `<ul class="facts-row"><li><b>${rows.length}</b> live picks</li><li>top health <b>${healthiest.facts.health.toFixed(1)}</b> ${short(healthiest)}</li><li>most stars <b>${count(biggest.facts.stars)}</b> ${short(biggest)}</li><li><b>${osi} of ${rows.length}</b> under an OSI license</li></ul>`;
}

const others = (rows: Row[]) => rows.slice(1, 3).map((row) => `<a href="/repo/${esc(row.facts.name)}">${esc(row.facts.name)}</a>`).join(" and ");
const lead = (row: Row) => `<a href="/repo/${esc(row.facts.name)}">${esc(row.facts.name)}</a> (health ${row.facts.health.toFixed(1)} of 10, ★ ${count(row.facts.stars)}, ${esc(license(row.facts).label)})`;

function build(repos: Record<string, Facts>, fetchedAt: string): (Page | TestedPage)[] {
  const pages: (Page | TestedPage)[] = [];
  for (const product of PRODUCTS) {
    const rows = rank(product.picks, repos, fetchedAt);
    if (rows.length < 2) continue;
    const tested = TESTED[product.slug];
    if (tested) {
      pages.push({ group: "Paid products", path: `/alternatives/${product.slug}/`, rows, h1: tested.h1, tested });
      continue;
    }
    pages.push({
      group: "Paid products", path: `/alternatives/${product.slug}/`, rows,
      title: fit(`${rows.length} open-source ${product.name} alternatives (${new Date(fetchedAt).getUTCFullYear()})`),
      description: upTo(`Open-source alternatives to ${product.name} for ${product.kind}, ranked by repo health: `, rows.map((row) => row.facts.name.split("/")[1])),
      h1: `Open-source alternatives to ${product.name}`,
      head: `<p class="sub">Paid product for ${esc(product.kind)}</p>`,
      answer: `The healthiest open-source alternative to ${esc(product.name)} for ${esc(product.kind)} right now is ${lead(rows[0])}. Also worth a look: ${others(rows)}.`,
      body: "",
    });
  }
  for (const dead of DEAD) {
    const target = repos[dead.repo];
    const rows = rank(dead.picks, repos, fetchedAt);
    if (!target || isLive(target, fetchedAt) || !rows.length) continue;
    const tested = TESTED[dead.repo];
    if (tested) {
      pages.push({ group: "Dead or archived repos", path: `/alternatives/repo/${slug(dead.repo)}/`, rows, h1: tested.h1, tested });
      continue;
    }
    const state = target.archived ? `archived on GitHub (last push ${day(target.pushedAt)})` : `quiet: no push since ${day(target.pushedAt)}`;
    pages.push({
      group: "Dead or archived repos", path: `/alternatives/repo/${slug(dead.repo)}/`, rows,
      title: fit(`${target.name.split("/")[1]} alternatives: live repos for ${dead.job}`, `${target.name.split("/")[1]} alternatives: maintained repos (${new Date(fetchedAt).getUTCFullYear()})`),
      description: upTo(`${target.name} is ${target.archived ? "archived" : "no longer updated"}. Live repos for the same job, by health: `, rows.map((row) => row.facts.name.split("/")[1])),
      h1: `Alternatives to ${target.name}`,
      head: targetRow(target, fetchedAt, ""),
      answer: `${esc(target.name)} is ${state}. For ${esc(dead.job)}, the healthiest live repo is ${lead(rows[0])}${rows.length > 1 ? `. Also worth a look: ${others(rows)}` : ""}.`,
      body: `<p>${esc(target.name)} has ${count(target.stars)} stars, so plenty of people land on the repo.${dead.notice ? ` ${esc(dead.notice)}` : ""}</p>`,
    });
  }
  for (const entry of LICENSED) {
    const target = repos[entry.repo];
    const rows = rank(entry.picks, repos, fetchedAt);
    if (!target || !rows.length) continue;
    const why = LICENSE_WHY.find(([match]) => entry.license.includes(match))?.[1] ?? "";
    const name = entry.title;
    const weak = rows.some((row) => row.facts.spdx && !PERMISSIVE.has(row.facts.spdx));
    pages.push({
      group: "Permissive-license alternatives", path: `/alternatives/permissive/${slug(entry.repo)}/`, rows,
      title: fit(`${name} alternatives with a permissive license (${new Date(fetchedAt).getUTCFullYear()})`, `${name} alternatives, permissive license (${new Date(fetchedAt).getUTCFullYear()})`),
      description: upTo(`${target.name} uses the ${entry.license}. Permissive picks for ${entry.job}, by health: `, rows.map((row) => row.facts.name.split("/")[1])),
      h1: `${name} alternatives with a permissive license`,
      head: targetRow(target, fetchedAt, `<span class="pill flag">${esc(entry.license)}</span>`),
      answer: `${esc(target.name)} ships under the ${esc(entry.license)}. For ${esc(entry.job)} under a permissive license, the healthiest pick is ${lead(rows[0])}${rows.length > 1 ? `. Also worth a look: ${others(rows)}` : ""}.`,
      body: `<p>${esc(why)}</p>` + (weak ? `<p class="muted">MPL 2.0 and the other weak copyleft licenses here only ask you to share changes to the files under that license, and your own code keeps your license.</p>` : ""),
    });
  }
  return pages;
}

/** The picks nobody ran, one line each: what it covers, license, stars and last push. */
function untested(rows: Row[], notes: Record<string, string>): string {
  return `<ul class="untested">${rows.map(({ facts }) => `<li><a href="/repo/${esc(facts.name)}">${esc(facts.name)}</a><span>${esc(notes[facts.name])}</span><small>${licText(license(facts))} · ★ ${count(facts.stars)} · last push ${day(facts.pushedAt)}</small></li>`).join("")}</ul>`;
}

const stard = (heading: string, scores: string) => `<aside class="stard panel"><div><h2>${heading}</h2><p>Stard scores ${scores}, marks archived repos, and suggests live replacements. Free and open source.</p></div><div class="actions"><a class="btn main" href="/organize">Check your stars</a><a class="btn star" href="https://github.com/armanckeser/stard">★ Star stard on GitHub</a></div></aside>`;
const topPick = (page: Page | TestedPage) => ("tested" in page ? `${page.tested.tools.length} tools installed and measured` : `Top pick ${esc(page.rows[0].facts.name)} · ${page.rows[0].facts.health.toFixed(1)}`);
const more = (related: (Page | TestedPage)[]) => `<h2>More alternatives</h2>
<ul class="related">${related.map((other) => `<li><a href="${other.path}">${esc(other.h1)}<small>${topPick(other)}</small></a></li>`).join("")}</ul>`;

/** A page with picks somebody ran: the tested tools first, in the order of the comparison. */
function renderTested(page: TestedPage, related: (Page | TestedPage)[]): AlternativesPage {
  const { tested } = page;
  const ran = new Set(tested.tools.flatMap((tool) => [tool.repo, ...(tool.with ?? [])]));
  const rest = page.rows.filter((row) => !ran.has(row.facts.name));
  const names = [...tested.tools.map((tool) => tool.repo), ...rest.map((row) => row.facts.name)];
  const list = { "@context": "https://schema.org", "@type": "ItemList", name: page.h1, numberOfItems: names.length,
    itemListElement: names.map((name, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "SoftwareSourceCode", name, codeRepository: `https://github.com/${name}`, url: `${SITE}/repo/${name}` } })) };
  return { path: page.path, title: tested.title, description: tested.description, h1: page.h1, ogTitle: page.h1, group: page.group, jsonLd: JSON.stringify(list), html: `${testedHtml(tested, untested(rest, tested.untested))}\n${stard("Check the repos you already starred", "the health of every repo you starred on GitHub")}\n${more(related)}` };
}

function render(page: Page | TestedPage, related: (Page | TestedPage)[], fetchedAt: string): AlternativesPage {
  if ("tested" in page) return renderTested(page, related);
  const list = { "@context": "https://schema.org", "@type": "ItemList", name: page.h1, itemListOrder: "https://schema.org/ItemListOrderDescending", numberOfItems: page.rows.length,
    itemListElement: page.rows.map((row, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "SoftwareSourceCode", name: row.facts.name, codeRepository: `https://github.com/${row.facts.name}`, url: `${SITE}/repo/${row.facts.name}` } })) };
  const html = `${page.head}
<div class="banner"><p>${page.answer}</p></div>
${page.body ? `<div class="prose">${page.body}</div>` : ""}
${tiles(page.rows)}
<h2>Compared</h2>
${table(page.rows)}
<p class="muted">Health is Stard's score from 0 to 10: recent commits (30%), share of issues closed (20%), contributors (20%), star pace (15%) and recent releases (15%). Archived repos score 0, and repos with no push in a year stay off these lists. GitHub data read on ${day(fetchedAt)}.</p>
<h2>Each pick</h2>
${grouped(page.rows, fetchedAt)}
${stard("Keep your stars this healthy", "every repo you starred on GitHub the same way")}
${more(related)}
${SORT}`;
  return { path: page.path, title: page.title, description: page.description, h1: page.h1, ogTitle: page.h1, group: page.group, jsonLd: JSON.stringify(list), html };
}

function index(pages: (Page | TestedPage)[], fetchedAt: string): AlternativesPage {
  const groups = [...new Set(pages.map((page) => page.group))];
  const intros: Record<string, string> = {
    "Paid products": "Open-source software that does the job of a paid app or service.",
    "Dead or archived repos": "Popular repos that are archived or quiet for a year, and the live repos people moved to.",
    "Permissive-license alternatives": "Popular repos under licenses such as BSL, SSPL or AGPL, and alternatives under MIT, Apache, BSD or MPL.",
  };
  const html = `<div class="banner"><p>Every list here comes from GitHub data: stars, license, last push and Stard's health score. Each pick was checked by hand to do the same job. GitHub data read on ${day(fetchedAt)}.</p></div>
${groups.map((group) => `<h2>${group}</h2><p class="muted">${intros[group]}</p><ul class="related">${pages.filter((page) => page.group === group).map((page) => `<li><a href="${page.path}">${esc(page.h1)}<small>${topPick(page)}</small></a></li>`).join("")}</ul>`).join("\n")}`;
  const list = { "@context": "https://schema.org", "@type": "ItemList", name: "Open-source alternatives", itemListElement: pages.map((page, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}${page.path}`, name: page.h1 })) };
  return { path: "/alternatives/", title: "Open-source alternatives, ranked by repo health · Stard", description: `${pages.length} lists of open-source alternatives to paid apps, dead repos and restrictive licenses, ranked by GitHub health score.`, h1: "Open-source alternatives, ranked by health", ogTitle: "Open-source alternatives", group: null, jsonLd: JSON.stringify(list), html };
}

/** Every /alternatives/ page, the index first, and the paths for the two sitemaps. */
export function alternativesPages(data: { fetchedAt: string; repos: Record<string, Facts> } = FACTS): { pages: AlternativesPage[]; sitemap: string[]; top: string[] } {
  const { fetchedAt, repos } = data;
  const pages = build(repos, fetchedAt);
  const rendered = pages.map((page) => render(page, pages.filter((other) => other.group === page.group && other !== page).slice(0, 8), fetchedAt));
  // The pages most worth indexing first: a short list Search Console can watch.
  const top = PRODUCTS.slice(0, 12).map((product) => `/alternatives/${product.slug}/`).filter((path) => pages.some((page) => page.path === path));
  return {
    pages: [index(pages, fetchedAt), ...rendered],
    sitemap: ["/alternatives/", ...pages.map((page) => page.path)],
    top: ["/", "/organize", "/guides/", "/alternatives/", ...top, "/alternatives/repo/opencode-ai/opencode/", "/alternatives/repo/minio/minio/", "/alternatives/permissive/hashicorp/terraform/", "/alternatives/permissive/redis/redis/"],
  };
}
