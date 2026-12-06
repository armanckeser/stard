import { escapeXml } from "../../server/cards.ts";
import { computeHealthScore } from "../../server/health.ts";
import { askGitHub } from "./github-budget.ts";
import type { FactsNode } from "./battle.ts";

// A repo's health as its /repo page shows it: stars gained per week, a year of commits,
// merged pull requests, new issues and releases, its license, and repos on the same
// topic. Two reads from GitHub (one REST, one GraphQL query of one point), kept in D1
// for a day so a page, and the list of top repos, can draw it within the Worker's
// subrequest budget.
//
// `repoHealthEmbed` draws the health block alone, for any page that shows a repo.

export type Related = { name: string; stars: number; description: string | null };

export type RepoHealth = {
  /** Stars gained each week, oldest first; `weekStart` is the first week's Sunday, epoch seconds. */
  weeks: number[];
  weekStart: number;
  /** The last 12 calendar months as YYYY-MM, oldest first, and each one's counts. */
  months: string[];
  commits: number[];
  merged: number[];
  issues: number[];
  releases: number[];
  license: { id: string; name: string } | null;
  lastCommit: string | null;
  latestRelease: string | null;
  related: Related[];
};

export type KeptHealth = { name: string; health: RepoHealth; readAt: number };

/** Where health is kept: D1's repo_health table, or nothing (every page reads GitHub). */
export type HealthStore = {
  read: (names: string[]) => Promise<KeptHealth[]>;
  keep: (name: string, health: RepoHealth, readAt: number) => Promise<void>;
};

export const HEALTH_KEPT_FOR = 24 * 3600 * 1000;

export function d1HealthStore(db: D1Database): HealthStore {
  return {
    read: async (names) => {
      if (names.length === 0) return [];
      const { results } = await db
        .prepare(`SELECT name, health, read_at FROM repo_health WHERE name IN (${names.map(() => "?").join(", ")})`)
        .bind(...names.map((name) => name.toLowerCase()))
        .all<{ name: string; health: string; read_at: number }>();
      return results.map((row) => ({ name: row.name, health: JSON.parse(row.health) as RepoHealth, readAt: row.read_at }));
    },
    keep: async (name, health, readAt) => {
      await db
        .prepare("INSERT INTO repo_health (name, health, read_at) VALUES (?, ?, ?) ON CONFLICT (name) DO UPDATE SET health = excluded.health, read_at = excluded.read_at")
        .bind(name.toLowerCase(), JSON.stringify(health), readAt)
        .run();
    },
  };
}

const HEADERS = (token: string) => ({ Authorization: `bearer ${token}`, "User-Agent": "stars-demo-lists", Accept: "application/vnd.github+json" });

type Week = { week: number; total: number };

/** The last 12 calendar months, the current one last, as [YYYY-MM, start, end). */
function monthsTo(now: number): [string, string, string][] {
  const today = new Date(now);
  return Array.from({ length: 12 }, (_, i) => {
    const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11 + i, 1));
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    return [start.toISOString().slice(0, 7), start.toISOString().slice(0, 10), end.toISOString().slice(0, 10)];
  });
}

type ActivityData = {
  h: {
    licenseInfo: { spdxId: string | null; name: string } | null;
    releases: { nodes: { createdAt: string }[] };
    defaultBranchRef: { target: Record<string, { totalCount: number } | string | undefined> | null } | null;
  } | null;
  b0?: { nodes: ({ nameWithOwner?: string; stargazerCount?: number; description?: string | null } | null)[] };
} & Record<string, { issueCount: number } | unknown>;

/** Reads `node`'s health from GitHub: two requests. */
export async function readHealth(token: string, node: FactsNode, now: number): Promise<RepoHealth> {
  const full = node.nameWithOwner;
  const [owner, name] = full.split("/");
  const months = monthsTo(now);
  const topic = node.repositoryTopics.nodes[0]?.topic.name;
  const near = topic ? `topic:${topic}` : node.primaryLanguage ? `language:${JSON.stringify(node.primaryLanguage.name)}` : null;
  const history = months.map(([, from, to], i) => `c${i}: history(since: "${from}T00:00:00Z", until: "${to}T00:00:00Z") { totalCount }`).join(" ");
  const searches = months
    .map(([, from, to], i) => {
      const range = `${from}..${to}`;
      return ` p${i}: search(query: ${JSON.stringify(`repo:${full} is:pr is:merged merged:${range}`)}, type: ISSUE, first: 0) { issueCount } i${i}: search(query: ${JSON.stringify(`repo:${full} is:issue created:${range}`)}, type: ISSUE, first: 0) { issueCount }`;
    })
    .join("");
  const related = near ? ` b0: search(query: ${JSON.stringify(`${near} stars:>=100 sort:stars-desc`)}, type: REPOSITORY, first: 7) { nodes { ... on Repository { nameWithOwner stargazerCount description } } }` : "";
  const query = `query { h: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { licenseInfo { spdxId name } releases(first: 100, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { createdAt } } defaultBranchRef { target { ... on Commit { committedDate ${history} } } } }${searches}${related} }`;

  const [weeksReply, activityReply] = await Promise.all([
    fetch(`https://api.github.com/repos/${full}/stargazers/history`, { headers: HEADERS(token) }),
    askGitHub(token, { query }),
  ]);
  const weeks = weeksReply.ok ? ((await weeksReply.json()) as Week[]).filter((week) => typeof week.total === "number").sort((a, b) => a.week - b.week) : [];
  const json = (await activityReply.json().catch(() => ({}))) as { data?: ActivityData };
  if (!json.data) throw new Error(`GitHub returned ${activityReply.status}`);
  const data = json.data;
  const target = data.h?.defaultBranchRef?.target ?? {};
  const countOf = (value: unknown) => (value as { totalCount?: number; issueCount?: number } | undefined)?.totalCount ?? (value as { issueCount?: number } | undefined)?.issueCount ?? 0;
  const releaseDates = data.h?.releases.nodes.map((release) => release.createdAt) ?? [];
  const license = data.h?.licenseInfo;
  return {
    weeks: weeks.map((week) => week.total),
    weekStart: weeks[0]?.week ?? 0,
    months: months.map(([month]) => month),
    commits: months.map((_, i) => countOf(target[`c${i}`])),
    merged: months.map((_, i) => countOf(data[`p${i}`])),
    issues: months.map((_, i) => countOf(data[`i${i}`])),
    releases: months.map(([month]) => releaseDates.filter((date) => date.startsWith(month)).length),
    license: license ? { id: license.spdxId ?? "OTHER", name: license.name } : null,
    lastCommit: typeof target.committedDate === "string" ? target.committedDate : node.pushedAt,
    latestRelease: releaseDates[0] ?? null,
    related: (data.b0?.nodes ?? [])
      .flatMap((repo) => (repo?.nameWithOwner && repo.nameWithOwner.toLowerCase() !== full.toLowerCase() ? [{ name: repo.nameWithOwner, stars: repo.stargazerCount ?? 0, description: repo.description ?? null }] : []))
      .slice(0, 6),
  };
}

/** `node`'s health: kept in `store` under a day old, or read from GitHub and kept. */
export async function healthFor(token: string, node: FactsNode, now: number, store?: HealthStore): Promise<RepoHealth> {
  const [kept] = store ? await store.read([node.nameWithOwner]).catch((error) => (console.error(error), [] as KeptHealth[])) : [];
  if (kept && now - kept.readAt < HEALTH_KEPT_FOR) return kept.health;
  const health = await readHealth(token, node, now);
  if (store) await store.keep(node.nameWithOwner, health, now).catch((error) => console.error(error));
  return health;
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
/** Stars gained in the last four weeks. */
export const recentStars = (health: RepoHealth) => sum(health.weeks.slice(-4));

export type Score = ReturnType<typeof computeHealthScore>;

/** Stard's health score for the repo (server/health.ts), with star growth read from the last four weeks of its history. */
export function scoreOf(node: FactsNode, health: RepoHealth): Score {
  const lastFour = health.weeks.length >= 4 ? recentStars(health) : null;
  return computeHealthScore(
    {
      id: node.nameWithOwner,
      isArchived: node.isArchived,
      pushedAt: health.lastCommit ?? node.pushedAt,
      stargazerCount: node.stargazerCount,
      openIssues: node.openIssues,
      closedIssues: node.closedIssues,
      mentionableUsers: node.mentionableUsers,
      releases: { nodes: health.latestRelease ? [{ createdAt: health.latestRelease }] : [] },
    },
    lastFour === null ? node.stargazerCount : node.stargazerCount - lastFour,
    lastFour === null ? null : 28,
  );
}

export type State = "alive" | "quiet" | "archived";
const QUIET_DAYS = 182;

export function stateOf(node: FactsNode, health: RepoHealth, now: number): State {
  if (node.isArchived) return "archived";
  const last = Date.parse(health.lastCommit ?? node.pushedAt ?? "");
  return Number.isFinite(last) && now - last < QUIET_DAYS * 24 * 3600 * 1000 ? "alive" : "quiet";
}

const PERMISSIVE = new Set(["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "0BSD", "Unlicense", "Zlib", "CC0-1.0", "BSL-1.0", "MIT-0", "WTFPL"]);

/** What a license lets you do, in a few words, and whether it needs a closer look. */
export function licenseNote(license: RepoHealth["license"]): { label: string; note: string; flag: boolean } {
  if (!license || license.id === "NOASSERTION" || license.id === "OTHER") return { label: license?.name ?? "No license", note: "GitHub can't tell what this license allows. Read the license before you use the code.", flag: true };
  if (PERMISSIVE.has(license.id)) return { label: license.id, note: "Permissive: fine in closed or open code.", flag: false };
  if (/^(A|L)?GPL|^MPL|^EPL|^EUPL|^CDDL|^OSL/.test(license.id)) return { label: license.id, note: "Copyleft: sharing changes or linked code can carry duties.", flag: true };
  return { label: license.id, note: `${license.name}. Read the license before you use the code.`, flag: true };
}

// Formatters built once: toLocaleString builds a new one on every call, and a page formats a few
// hundred numbers and dates (each chart bar has a title), which cost more CPU than the rest of the page.
const NUMBER = new Intl.NumberFormat("en-US");
const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const MONTH = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const WEEK = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export const count = (n: number) => NUMBER.format(n);
const compact = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
export const dateOf = (iso: string | null) => (iso ? DATE.format(new Date(iso)) : "never");
const monthName = (month: string) => MONTH.format(new Date(`${month}-01T00:00:00Z`));
const weekName = (seconds: number) => WEEK.format(new Date(seconds * 1000));

/** A line of weekly stars, for a list row. */
export function sparkline(values: number[], label: string): string {
  if (values.length < 2) return "";
  const [w, h] = [96, 24];
  const max = Math.max(1, ...values);
  const points = values.map((value, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(h - 2 - (value / max) * (h - 4)).toFixed(1)}`);
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${escapeXml(label)}"><polyline points="${points.join(" ")}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
}

/** Bars for each value, the last `strong` drawn in the accent; each bar names its value on hover. */
function bars(values: number[], labels: string[], strong: number, height: number, unit: string): string {
  const w = 100 / values.length;
  const max = Math.max(1, ...values);
  const drawn = values
    .map((value, i) => {
      const barHeight = value === 0 ? 0 : Math.max(1.5, (value / max) * (height - 2));
      const tone = i >= values.length - strong ? "bar" : "bar soft";
      return `<rect class="${tone}" x="${(i * w + w * 0.12).toFixed(2)}" y="${(height - barHeight).toFixed(2)}" width="${(w * 0.76).toFixed(2)}" height="${barHeight.toFixed(2)}" rx="0.6"><title>${escapeXml(`${labels[i]}: ${count(value)} ${unit}`)}</title></rect>`;
    })
    .join("");
  return `<svg class="bars" viewBox="0 0 100 ${height}" preserveAspectRatio="none" role="img" aria-label="${escapeXml(`${unit} by ${labels.length > 12 ? "week" : "month"}`)}">${drawn}</svg>`;
}

/** Stars gained per week, the last four in the accent. */
export function starHistoryChart(health: RepoHealth): string {
  if (health.weeks.length === 0) return `<p class="muted">GitHub has no star history for this repo yet.</p>`;
  const labels = health.weeks.map((_, i) => `Week of ${weekName(health.weekStart + i * 7 * 86400)}`);
  const total = sum(health.weeks);
  const recent = recentStars(health);
  const peak = Math.max(...health.weeks);
  const peakAt = health.weeks.indexOf(peak);
  return (
    `<figure class="chart"><figcaption><b>+${count(recent)} stars in the last 4 weeks</b><span class="muted"> · +${count(total)} in ${health.weeks.length} weeks, busiest week ${weekName(health.weekStart + peakAt * 7 * 86400)} (+${count(peak)})</span></figcaption>` +
    `<div class="plot"><span class="ymax">${compact(peak)}</span>${bars(health.weeks, labels, 4, 60, "new stars")}</div>` +
    `<div class="axis"><span>${weekName(health.weekStart)}</span><span>${weekName(health.weekStart + (health.weeks.length - 1) * 7 * 86400)}</span></div></figure>`
  );
}

/** A year of commits, merged pull requests, new issues and releases, one small chart each on its own scale. */
export function activityCharts(health: RepoHealth): string {
  const labels = health.months.map((month) => `${monthName(month)} ${month.slice(0, 4)}`);
  const panels: [string, number[], string][] = [
    ["Commits", health.commits, "commits"],
    ["Merged PRs", health.merged, "merged pull requests"],
    ["New issues", health.issues, "issues opened"],
    ["Releases", health.releases, "releases"],
  ];
  return (
    `<div class="activity">` +
    panels
      .map(
        ([title, values, unit]) =>
          `<figure class="chart small"><figcaption><span class="label">${title}</span><b>${count(sum(values))}</b><span class="muted"> in 12 months</span></figcaption>${bars(values, labels, 3, 36, unit)}<div class="axis"><span>${monthName(health.months[0])}</span><span>${monthName(health.months[11])}</span></div></figure>`,
      )
      .join("") +
    `</div>`
  );
}

const PARTS: [keyof Score["data"], string, number][] = [
  ["commit_recency", "Recent commits", 30],
  ["issue_resolution", "Issues closed", 20],
  ["contributors", "Contributors", 20],
  ["star_velocity", "Star growth", 15],
  ["release_cadence", "Recent releases", 15],
];

const STATE_TEXT: Record<State, string> = { alive: "Alive", quiet: "Quiet", archived: "Archived" };

export type HealthView = { node: FactsNode; health: RepoHealth; now: number };

/**
 * The health block for one repo: its state, Stard's score out of 10 and the score's
 * parts, license and last commit. HTML with inline SVG; needs REPO_HEALTH_CSS on the page.
 */
export function repoHealthEmbed({ node, health, now }: HealthView): string {
  const score = scoreOf(node, health);
  const state = stateOf(node, health, now);
  const license = licenseNote(health.license);
  const tone = score.score >= 7 ? "good" : score.score >= 4 ? "warn" : "bad";
  const parts = PARTS.map(([key, label, weight]) => {
    const value = Number(score.data[key] ?? 0);
    return `<li><span>${label} <span class="muted">${weight}%</span></span><span class="meter"><i style="width:${value * 10}%"></i></span><b>${value.toFixed(1)}</b></li>`;
  }).join("");
  return (
    `<section class="health" aria-label="Repo health">` +
    `<div class="health-top"><div class="score ${tone}"><b>${score.score.toFixed(1)}</b><span>/10 health</span></div>` +
    `<div><span class="badge ${state}">${STATE_TEXT[state]}</span>` +
    `<p class="muted">Last commit ${dateOf(health.lastCommit)}${health.latestRelease ? ` · last release ${dateOf(health.latestRelease)}` : " · no releases"}</p></div></div>` +
    (state === "archived" ? `<p class="muted">The owners archived this repo, so the score is 0. The code still runs, but nobody fixes bugs here.</p>` : `<ul class="parts">${parts}</ul>`) +
    `<p class="license${license.flag ? " flag" : ""}"><b>${escapeXml(license.label)}</b> ${escapeXml(license.note)}</p>` +
    `</section>`
  );
}

/** The styles the health block and the charts need; the page's own colors stay its own. */
export const REPO_HEALTH_CSS = `
.health{border:1px solid var(--line);border-radius:12px;padding:16px;background:var(--panel)}
.health-top{display:flex;gap:16px;align-items:center}
.health-top p{margin:4px 0 0;font-size:14px}
.score{display:flex;flex-direction:column;align-items:center;justify-content:center;width:84px;height:84px;border-radius:50%;border:3px solid currentColor;flex:none}
.score b{font-size:28px;line-height:1;color:var(--ink)}
.score span{font-size:11px;color:var(--soft)}
.score.good{color:var(--good)}.score.warn{color:var(--warn)}.score.bad{color:var(--bad)}
.badge{display:inline-block;padding:2px 10px;border-radius:99px;font-size:13px;font-weight:700}
.badge.alive{background:color-mix(in oklch,var(--good) 20%,transparent);color:var(--good)}
.badge.quiet{background:color-mix(in oklch,var(--warn) 20%,transparent);color:var(--warn)}
.badge.archived{background:color-mix(in oklch,var(--soft) 25%,transparent);color:var(--soft)}
.parts{list-style:none;padding:0;margin:16px 0 0;display:grid;gap:6px;font-size:14px}
.parts li{display:grid;grid-template-columns:150px 1fr 32px;gap:10px;align-items:center;margin:0}
.parts b{text-align:right}
.meter{height:6px;border-radius:3px;background:var(--line);overflow:hidden}
.meter i{display:block;height:100%;background:var(--good)}
.license{margin:14px 0 0;font-size:14px;color:var(--soft)}
.license b{color:var(--ink)}
.license.flag b{color:var(--warn)}
.chart{margin:0}
.chart figcaption{font-size:15px;margin-bottom:8px}
.chart .label{display:block;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--soft)}
.chart.small b{font-size:22px}
.plot{position:relative}
.ymax{position:absolute;top:-2px;left:0;font-size:11px;color:var(--soft)}
.bars{display:block;width:100%;height:120px}
.chart.small .bars{height:56px}
.bar{fill:var(--good)}.bar.soft{fill:color-mix(in oklch,var(--good) 45%,transparent)}
.bar:hover{fill:var(--accent)}
.axis{display:flex;justify-content:space-between;font-size:11px;color:var(--soft);border-top:1px solid var(--line);padding-top:4px}
.activity{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}
@media (min-width:720px){.activity{grid-template-columns:repeat(4,1fr)}}
.spark{color:var(--good);vertical-align:middle}
@media (max-width:480px){.parts li{grid-template-columns:1fr 32px}.parts .meter{grid-column:1/-1;grid-row:2}}
`;
