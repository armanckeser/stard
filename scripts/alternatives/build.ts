// Writes the /alternatives/ pages and their sitemaps into public/ from catalog.ts (which
// repo replaces what) and facts.json (GitHub's numbers, from refresh.ts). Static HTML,
// so search engines read every page without running the app.
//
//   npx tsx scripts/alternatives/build.ts

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { DEAD, LICENSE_LABELS, LICENSE_WHY, LICENSED, PRODUCTS, type Pick } from "./catalog.ts";
import type { Facts } from "./refresh.ts";
import { escapeXml as esc } from "../../server/cards.ts";

const SITE = "https://stard.armanckeser.com";
const YEAR = 365 * 86_400_000;
const OSI = new Set(["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "MPL-2.0", "GPL-2.0", "GPL-3.0", "LGPL-2.1", "LGPL-3.0", "AGPL-3.0", "EPL-2.0", "Unlicense", "0BSD"]);
const PERMISSIVE = new Set(["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "Unlicense", "0BSD"]);

type Row = Pick & { facts: Facts };
type Page = { path: string; title: string; description: string; h1: string; answer: string; body: string; rows: Row[]; group: string };

const count = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n));
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "never");
const slug = (repo: string) => repo.toLowerCase();

/** A repo still worth moving to: not archived, and pushed within the year before the data was read. */
export function isLive(facts: Facts | undefined, fetchedAt: string): facts is Facts {
  return Boolean(facts && !facts.archived && facts.pushedAt && Date.parse(fetchedAt) - Date.parse(facts.pushedAt) < YEAR);
}

/** The live picks, open-source licenses before source-available, then healthiest first, stars breaking ties. */
export function rank(picks: Pick[], repos: Record<string, Facts>, fetchedAt: string): Row[] {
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
const meter = (score: number) => `<span class="meter ${band(score)}" aria-hidden="true"><i style="width:${score * 10}%"></i></span><b>${score.toFixed(1)}</b>`;
const SIGNALS: [string, string][] = [["commit_recency", "Recent commits"], ["issue_resolution", "Issues closed"], ["contributors", "Contributors"], ["star_velocity", "Star pace"], ["release_cadence", "Recent releases"]];

function table(rows: Row[]): string {
  const body = rows.map((row) => {
    const lic = license(row.facts);
    return `<tr><th scope="row"><a href="/repo/${esc(row.facts.name)}">${esc(row.facts.name)}</a></th><td>★ ${count(row.facts.stars)}</td><td>${esc(lic.label)}</td><td>${OSI_TEXT[lic.osi]}</td><td>${day(row.facts.pushedAt)}</td><td class="health">${meter(row.facts.health)}</td><td>${esc(row.platforms)}</td></tr>`;
  });
  return `<div class="scroll"><table><thead><tr><th scope="col">Repo</th><th scope="col">Stars</th><th scope="col">License</th><th scope="col">OSI</th><th scope="col">Last push</th><th scope="col">Health</th><th scope="col">Runs on</th></tr></thead><tbody>${body.join("")}</tbody></table></div>`;
}

function cards(rows: Row[]): string {
  return rows.map((row) => {
    const bars = SIGNALS.map(([key, label]) => `<li><span>${label}</span><span class="meter ${band(row.facts.signals[key] ?? 0)}"><i style="width:${(row.facts.signals[key] ?? 0) * 10}%"></i></span></li>`).join("");
    return `<section class="pick"><h3><a href="/repo/${esc(row.facts.name)}">${esc(row.facts.name)}</a> <span class="score">${meter(row.facts.health)}</span></h3>` +
      (row.facts.description ? `<p class="desc">${esc(row.facts.description)}</p>` : "") +
      (row.note ? `<p class="note">${esc(row.note)}</p>` : "") +
      `<ul class="signals" aria-label="Health signals, each out of 10">${bars}</ul>` +
      `<p class="links"><a href="/repo/${esc(row.facts.name)}">Stats and card</a> · <a href="https://github.com/${esc(row.facts.name)}">GitHub</a></p></section>`;
  }).join("");
}

const others = (rows: Row[]) => rows.slice(1, 3).map((row) => `<a href="/repo/${esc(row.facts.name)}">${esc(row.facts.name)}</a>`).join(" and ");
const lead = (row: Row) => `<a href="/repo/${esc(row.facts.name)}">${esc(row.facts.name)}</a> (health ${row.facts.health.toFixed(1)} of 10, ★ ${count(row.facts.stars)}, ${esc(license(row.facts).label)})`;

function build(repos: Record<string, Facts>, fetchedAt: string): Page[] {
  const pages: Page[] = [];
  for (const product of PRODUCTS) {
    const rows = rank(product.picks, repos, fetchedAt);
    if (rows.length < 2) continue;
    pages.push({
      group: "Paid products", path: `/alternatives/${product.slug}/`, rows,
      title: `${rows.length} open-source alternatives to ${product.name} (${new Date(fetchedAt).getUTCFullYear()}) · Stard`,
      description: `Open-source alternatives to ${product.name} for ${product.kind}, ranked by repo health: ${rows.map((row) => row.facts.name.split("/")[1]).join(", ")}. Stars, license and last push from GitHub.`,
      h1: `Open-source alternatives to ${product.name}`,
      answer: `The healthiest open-source alternative to ${esc(product.name)} for ${esc(product.kind)} right now is ${lead(rows[0])}. Also worth a look: ${others(rows)}.`,
      body: "",
    });
  }
  for (const dead of DEAD) {
    const target = repos[dead.repo];
    const rows = rank(dead.picks, repos, fetchedAt);
    if (!target || isLive(target, fetchedAt) || !rows.length) continue;
    const state = target.archived ? `archived on GitHub (last push ${day(target.pushedAt)})` : `quiet: no push since ${day(target.pushedAt)}`;
    pages.push({
      group: "Dead or archived repos", path: `/alternatives/repo/${slug(dead.repo)}/`, rows,
      title: `${target.name.split("/")[1]} alternatives: live repos for ${dead.job} · Stard`,
      description: `${target.name} is ${target.archived ? "archived" : "no longer updated"}. Live repos that do the same job, ranked by health: ${rows.map((row) => row.facts.name).join(", ")}.`,
      h1: `Alternatives to ${target.name}`,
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
      title: `${name} alternatives with a permissive license · Stard`,
      description: `${target.name} uses the ${entry.license}. Alternatives for ${entry.job} under permissive licenses, ranked by repo health: ${rows.map((row) => row.facts.name).join(", ")}.`,
      h1: `${name} alternatives with a permissive license`,
      answer: `${esc(target.name)} ships under the ${esc(entry.license)}. For ${esc(entry.job)} under a permissive license, the healthiest pick is ${lead(rows[0])}${rows.length > 1 ? `. Also worth a look: ${others(rows)}` : ""}.`,
      body: `<p>${esc(why)}</p>` + (weak ? `<p class="muted">MPL 2.0 and the other weak copyleft licenses here only ask you to share changes to the files under that license, and your own code keeps your license.</p>` : ""),
    });
  }
  return pages;
}

function shell(page: Omit<Page, "rows" | "group" | "answer">, main: string, jsonLd: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
<link rel="canonical" href="${SITE}${page.path}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(page.h1)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${SITE}${page.path}">
<meta property="og:image" content="${SITE}/og.jpg">
<link rel="icon" href="/favicon.svg">
<link rel="stylesheet" href="/alternatives/alternatives.css">
<script type="application/ld+json">${jsonLd}</script>
</head>
<body>
<nav class="top"><a href="/">Stard</a><a href="/alternatives/">Alternatives</a><a href="/guides/">Guides</a></nav>
<main>
${main}
</main>
</body>
</html>
`;
}

function render(page: Page, related: Page[], fetchedAt: string): string {
  const list = { "@context": "https://schema.org", "@type": "ItemList", name: page.h1, itemListOrder: "https://schema.org/ItemListOrderDescending", numberOfItems: page.rows.length,
    itemListElement: page.rows.map((row, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "SoftwareSourceCode", name: row.facts.name, codeRepository: `https://github.com/${row.facts.name}`, url: `${SITE}/repo/${row.facts.name}` } })) };
  const main = `<h1>${esc(page.h1)}</h1>
<div class="answer"><p>${page.answer}</p></div>
${page.body}
<h2>Compared</h2>
${table(page.rows)}
<p class="muted">Health is Stard's score from 0 to 10: recent commits (30%), share of issues closed (20%), contributors (20%), star pace (15%) and recent releases (15%). Archived repos score 0, and repos with no push in a year stay off these lists. GitHub data read on ${day(fetchedAt)}.</p>
<h2>Each pick</h2>
${cards(page.rows)}
<aside class="stard"><h2>Keep your stars this healthy</h2><p>Stard scores every repo you starred on GitHub the same way, marks archived repos, and suggests live replacements. Free and open source.</p><a class="button" href="/organize">Check your stars</a></aside>
<h2>More alternatives</h2>
<ul class="related">${related.map((other) => `<li><a href="${other.path}">${esc(other.h1)}</a></li>`).join("")}</ul>`;
  return shell(page, main, JSON.stringify(list).replace(/</g, "\\u003c"));
}

function index(pages: Page[], fetchedAt: string): string {
  const groups = [...new Set(pages.map((page) => page.group))];
  const intros: Record<string, string> = {
    "Paid products": "Open-source software that does the job of a paid app or service.",
    "Dead or archived repos": "Popular repos that are archived or quiet for a year, and the live repos people moved to.",
    "Permissive-license alternatives": "Popular repos under licenses such as BSL, SSPL or AGPL, and alternatives under MIT, Apache, BSD or MPL.",
  };
  const main = `<h1>Open-source alternatives, ranked by health</h1>
<p class="lede">Every list here comes from GitHub data: stars, license, last push and Stard's health score. Each pick was checked by hand to do the same job. GitHub data read on ${day(fetchedAt)}.</p>
${groups.map((group) => `<h2>${group}</h2><p class="muted">${intros[group]}</p><ul class="related">${pages.filter((page) => page.group === group).map((page) => `<li><a href="${page.path}">${esc(page.h1)}</a></li>`).join("")}</ul>`).join("\n")}`;
  const list = { "@context": "https://schema.org", "@type": "ItemList", name: "Open-source alternatives", itemListElement: pages.map((page, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}${page.path}`, name: page.h1 })) };
  return shell({ path: "/alternatives/", title: "Open-source alternatives, ranked by repo health · Stard", description: `${pages.length} lists of open-source alternatives to paid apps, dead repos and restrictive licenses, ranked by GitHub health score.`, h1: "Open-source alternatives", body: "" }, main, JSON.stringify(list));
}

const urlset = (paths: string[]) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((path) => `  <url><loc>${SITE}${path}</loc></url>`).join("\n")}\n</urlset>\n`;

function write(path: string, text: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

if (process.argv[1]?.endsWith("build.ts")) {
  const { fetchedAt, repos } = JSON.parse(readFileSync("scripts/alternatives/facts.json", "utf8")) as { fetchedAt: string; repos: Record<string, Facts> };
  const pages = build(repos, fetchedAt);
  for (const page of pages) {
    const related = pages.filter((other) => other.group === page.group && other !== page).slice(0, 8);
    write(`public${page.path}index.html`, render(page, related, fetchedAt));
  }
  write("public/alternatives/index.html", index(pages, fetchedAt));
  write("public/sitemap-alternatives.xml", urlset(["/alternatives/", ...pages.map((page) => page.path)]));
  // The pages most worth indexing first: a short list Search Console can watch.
  const top = PRODUCTS.slice(0, 12).map((product) => `/alternatives/${product.slug}/`).filter((path) => pages.some((page) => page.path === path));
  write("public/sitemap-top.xml", urlset(["/", "/organize", "/guides/", "/alternatives/", ...top, "/alternatives/repo/opencode-ai/opencode/", "/alternatives/permissive/hashicorp/terraform/", "/alternatives/permissive/redis/redis/"]));
  for (const group of new Set(pages.map((page) => page.group))) console.log(`${group}: ${pages.filter((page) => page.group === group).length}`);
}
