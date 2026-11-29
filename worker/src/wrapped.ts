import { CLASSES } from "../../server/character.ts";
import { WRAPPED_FONTS, compact, escapeXml, wrappedCard, wrappedNoteCard } from "../../server/cards.ts";
import { SITE_ORIGIN } from "../../server/site.ts";
import { WRAPPED_YEAR, countText, reachedBefore, summaryLine, wrappedStats, type StarEdge, type WrappedStats } from "../../server/wrapped.ts";
import { gql } from "./battle.ts";
import { LOGIN, avatarData, svg } from "./cards.ts";
import { DAY, HOUR, cacheKeyFor, readThrough, type CacheDeps } from "./edge-cache.ts";
import { busyUntil } from "./github-budget.ts";
import { image, png } from "./share.ts";

// "Your 2026 in stars": someone's year of public GitHub stars as a card and a page to
// share it from. Public stars only, read with the Worker's token; no sign-in.
//
//   /wrapped                               a box to type a username in
//   /wrapped/<login>                       the page: the card, share buttons, a README snippet
//   /api/card/wrapped.svg?user=<login>     the card, for a README
//   /api/card/wrapped.png?user=<login>     the card, for link previews (they don't take SVG)
//
// A year's stars are read once a day per data center, newest first, a page of 100 at a
// time until a page reaches back past January 1, and never more than MAX_PAGES pages.

export const WRAPPED_PAGE_PATH = /^\/wrapped(?:\/([^/]*))?\/?$/;
export const WRAPPED_CARD_PATH = /^\/api\/card\/wrapped\.(svg|png)$/;
export const WRAPPED_STATS_PATH = /^\/api\/wrapped\/stats$/;

/** At most this many pages of 100 stars are read; a year with more is shown as "1,000+". */
export const MAX_PAGES = 10;
const STATS_LIFETIME = { fresh: DAY, keep: 7 * DAY };
// A drawn card is kept a shorter while than the stats it is drawn from, so it catches up within the hour.
const CARD_LIFETIME = { fresh: HOUR, keep: DAY };
const PNG_FONT = "Space Grotesk";
const REPO_URL = "https://github.com/armanckeser/stard";

/** `blocked` is the block list of accounts that asked not to have their stars read (worker/src/no-play.ts). */
export type WrappedDeps = CacheDeps & { token: string; blocked?: ReadonlySet<string> };

type StarsPage = {
  user: {
    login: string;
    avatarUrl: string;
    starredRepositories: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      edges: (StarEdge & { node: StarEdge["node"] & { isPrivate: boolean } })[];
    };
  } | null;
};

/** One page of someone's stars, newest first. The login was checked against LOGIN, so the query keeps its shape. */
const starsQuery = (login: string, after: string | null) => `query { user(login: ${JSON.stringify(login)}) {
  login avatarUrl(size: 160)
  starredRepositories(first: 100, ${after ? `after: ${JSON.stringify(after)}, ` : ""}orderBy: { field: STARRED_AT, direction: DESC }) {
    pageInfo { hasNextPage endCursor }
    edges { starredAt node { nameWithOwner isPrivate stargazerCount createdAt pushedAt isArchived primaryLanguage { name color } } }
  }
} }`;

/** Someone's stars back to the start of `year`, or null when there is no such user. */
export async function readYear(token: string, login: string, year = WRAPPED_YEAR): Promise<{ login: string; avatarUrl: string; edges: StarEdge[]; capped: boolean } | null> {
  const edges: StarEdge[] = [];
  let after: string | null = null;
  for (let page = 0; ; page++) {
    const data: StarsPage = await gql<StarsPage>(token, starsQuery(login, after));
    const user = data.user;
    if (!user) return null;
    const read: NonNullable<StarsPage["user"]>["starredRepositories"] = user.starredRepositories;
    edges.push(...read.edges.filter((edge) => !edge.node.isPrivate));
    const done = !read.pageInfo.hasNextPage || reachedBefore(read.edges, year);
    if (done || page === MAX_PAGES - 1) return { login: user.login, avatarUrl: user.avatarUrl, edges, capped: !done };
    after = read.pageInfo.endCursor;
  }
}

/** What a Wrapped read came to: the year, no such user, GitHub busy until a time, or GitHub not answering. */
type Outcome =
  | { kind: "ok"; login: string; avatar: string | null; stats: WrappedStats }
  | { kind: "missing" }
  | { kind: "refused" }
  | { kind: "busy"; until: number }
  | { kind: "failed" };

const noStore = (body: unknown, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Someone's year, read through the edge cache: GitHub is asked at most once a day per data center. */
async function wrappedOf(login: string, origin: string, deps: WrappedDeps): Promise<Outcome> {
  // Before the cache, so nothing read before the account asked is served after.
  if (deps.blocked?.has(login.toLowerCase())) return { kind: "refused" };
  const key = cacheKeyFor(new URL(`/api/wrapped/stats?v=2&user=${login}`, origin), true);
  const reply = await readThrough(
    key,
    async () => {
      // A year not read yet waits while the token's points are low, so the cards in READMEs keep working.
      const busy = busyUntil(deps.now);
      if (busy !== null) return noStore({ busyUntil: busy }, 503);
      try {
        const read = await readYear(deps.token, login);
        if (!read) return Response.json({ missing: true }, { status: 404 });
        const avatar = await avatarData(read.avatarUrl);
        return Response.json({ login: read.login, avatar, stats: wrappedStats(read.edges, deps.now, read.capped, WRAPPED_YEAR, read.login) });
      } catch (error) {
        console.error(error);
        return noStore({ failed: true }, 502);
      }
    },
    STATS_LIFETIME,
    deps,
  );
  if (reply.status === 404) return { kind: "missing" };
  if (reply.status === 503) return { kind: "busy", until: ((await reply.json()) as { busyUntil: number }).busyUntil };
  if (!reply.ok) return { kind: "failed" };
  return { kind: "ok", ...((await reply.json()) as { login: string; avatar: string | null; stats: WrappedStats }) };
}

const REFUSED = "This account asked Stard not to read its stars.";

const minutesUntil = (until: number, now: number) => Math.max(1, Math.ceil((until - now) / 60_000));
const soFar = (now: number) => now < Date.UTC(WRAPPED_YEAR + 1, 0, 1);

function busyNote(until: number, now: number): string {
  const minutes = minutesUntil(until, now);
  return `GitHub is busy. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}

async function picture(kind: string, drawing: string, status: number): Promise<Response> {
  const cacheSeconds = status >= 500 ? 0 : 3600;
  return kind === "svg" ? svg(drawing, status, cacheSeconds) : image(await png(drawing), status, cacheSeconds);
}

/** Someone's year as data, for the home page's hub: the numbers the card draws, and the star type. */
export async function wrappedStatsResponse(url: URL, deps: WrappedDeps): Promise<Response> {
  const login = url.searchParams.get("user") ?? "";
  if (!LOGIN.test(login)) return Response.json({ error: "Not a GitHub username." }, { status: 400 });
  const year = await wrappedOf(login, url.origin, deps);
  if (year.kind === "ok") return Response.json({ login: year.login, stats: year.stats }, { headers: { "Cache-Control": "public, max-age=300" } });
  const status = year.kind === "missing" ? 404 : year.kind === "refused" ? 403 : year.kind === "busy" ? 503 : 502;
  return Response.json({ error: year.kind }, { status, headers: { "Cache-Control": "no-store" } });
}

/** The card, as SVG for a README or PNG for a link preview. */
export async function wrappedCardResponse(kind: string, url: URL, deps: WrappedDeps): Promise<Response> {
  const font = kind === "svg" ? WRAPPED_FONTS : PNG_FONT;
  const login = url.searchParams.get("user") ?? "";
  if (!LOGIN.test(login)) return picture(kind, wrappedNoteCard("stard", "This card needs a GitHub username, as ?user=<login>.", soFar(deps.now), font), 400);
  if (deps.blocked?.has(login.toLowerCase())) return picture(kind, wrappedNoteCard(login, REFUSED, soFar(deps.now), font), 403);
  return readThrough(
    cacheKeyFor(new URL(`${url.pathname}?user=${login}`, url.origin), true),
    async () => {
      const year = await wrappedOf(login, url.origin, deps);
      if (year.kind === "ok") return picture(kind, wrappedCard(year.login, year.avatar, year.stats, font), 200);
      if (year.kind === "missing") return picture(kind, wrappedNoteCard(login, `No GitHub user called ${login}.`, soFar(deps.now), font), 404);
      const note = year.kind === "refused" ? REFUSED : year.kind === "busy" ? busyNote(year.until, deps.now) : "GitHub didn't answer. This card will be back shortly.";
      return picture(kind, wrappedNoteCard(login, note, soFar(deps.now), font), year.kind === "busy" ? 503 : 502);
    },
    CARD_LIFETIME,
    deps,
  );
}

const STYLE = `
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:#0f1114;color:#f2f0eb;font:16px/1.5 "Space Grotesk",system-ui,sans-serif}
a{color:#f5c84b}
main{max-width:880px;margin:0 auto;padding:24px 16px 48px}
header{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:20px}
header a{color:#f2f0eb;text-decoration:none;font-weight:700}
h1{font-size:clamp(26px,5vw,40px);line-height:1.15;letter-spacing:-0.8px;margin:0 0 8px;overflow-wrap:anywhere}
h2{font-size:18px;margin:32px 0 8px}
.lead{font-size:19px;margin:0 0 20px;color:#c5cad0}
.muted{color:#8b949e}
.example{display:block;margin-top:24px}
.card{display:block;width:100%;height:auto;border-radius:12px;border:1px solid #262b31}
.next{display:flex;flex-wrap:wrap;gap:12px;margin:24px 0 8px}
.button{display:inline-flex;align-items:center;gap:8px;padding:12px 18px;border-radius:8px;font-weight:700;text-decoration:none;border:1px solid #262b31;color:#f2f0eb;background:#161a1f}
.button.primary{background:#2f9e7a;border-color:#2f9e7a;color:#fff;font-size:18px}
.button.star{background:#f5c84b;border-color:#f5c84b;color:#14171a}
.share{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
.icon{padding:12px;width:48px;height:48px;justify-content:center}
.icon svg{width:22px;height:22px;fill:currentColor}
.finds{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin:16px 0}
.finds .find{margin:0}
.dot{width:12px;height:12px;border-radius:50%;display:inline-block}
.find{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;align-items:center;margin:16px 0;padding:16px;border:1px solid #262b31;border-radius:12px;background:#161a1f;color:#f2f0eb;text-decoration:none}
.find img{width:48px;height:48px;border-radius:10px;grid-row:span 2}
.find small{color:#8b949e;font-size:12px;letter-spacing:1px;text-transform:uppercase}
.find b{font-size:20px;overflow-wrap:anywhere}
.grow{grid-column:1/-1;display:flex;align-items:center;gap:10px;margin-top:10px;font-weight:700;white-space:nowrap}
.grow i{flex:1;height:4px;border-radius:2px;background:linear-gradient(90deg,#3a4048,#f5c84b)}
.grow .now{color:#f5c84b;font-size:22px}
form{display:flex;gap:8px;flex-wrap:wrap}
.next + form{margin-top:32px}
form input{flex:1;min-width:180px;padding:12px;border-radius:8px;border:1px solid #262b31;background:#161a1f;color:#f2f0eb;font:inherit}
button{cursor:pointer;font:inherit}
form button{padding:10px 16px;border-radius:8px;border:1px solid #262b31;background:#161a1f;color:#f2f0eb;font-weight:700}
footer{margin-top:40px;color:#8b949e;font-size:14px}
`;

// Copies the README snippet; the share links work without it.
const COPY_SCRIPT = `document.querySelectorAll("[data-copy]").forEach(function(b){b.addEventListener("click",function(){navigator.clipboard&&navigator.clipboard.writeText(b.dataset.copy).then(function(){b.title="Copied";b.style.borderColor="#2f9e7a";});});});`;

type Meta = { title: string; description: string; path: string; image: string; alt: string };

function page(meta: Meta, body: string): string {
  const tags = [
    ["property", "og:type", "website"],
    ["property", "og:url", `${SITE_ORIGIN}${meta.path}`],
    ["property", "og:title", meta.title],
    ["property", "og:description", meta.description],
    ["property", "og:image", meta.image],
    ["property", "og:image:width", "1200"],
    ["property", "og:image:height", "630"],
    ["property", "og:image:alt", meta.alt],
    ["name", "twitter:card", "summary_large_image"],
    ["name", "twitter:title", meta.title],
    ["name", "twitter:description", meta.description],
    ["name", "twitter:image", meta.image],
  ].map(([kind, key, value]) => `<meta ${kind}="${key}" content="${escapeXml(value)}">`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeXml(meta.title)}</title><meta name="description" content="${escapeXml(meta.description)}"><link rel="canonical" href="${SITE_ORIGIN}${escapeXml(meta.path)}">${tags}
<link rel="icon" href="/favicon.svg"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;700&display=swap">
<style>${STYLE}</style></head><body><main><header><a href="/wrapped">★ stard</a><a class="button star" href="${REPO_URL}">★ Star stard on GitHub</a></header>${body}
<footer>Public stars only, read from GitHub once a day. Months are counted in UTC. Stard is free and open source: <a href="${REPO_URL}">${REPO_URL.replace("https://", "")}</a></footer>
</main><script>${COPY_SCRIPT}</script></body></html>`;
}

function html(body: string, status: number): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": status >= 500 ? "no-store" : "public, max-age=300", "X-Content-Type-Options": "nosniff" },
  });
}

const makeYours = (value = "") =>
  `<form action="/wrapped" method="get"><input name="user" value="${escapeXml(value)}" placeholder="GitHub username" aria-label="GitHub username" autocapitalize="off" autocomplete="off" spellcheck="false" required><button type="submit">See my year</button></form>`;

const intro = `Every Wrapped sums up commits. This one sums up what you starred: how many repos, your top languages, your earliest, oldest and smallest finds, and the game class you star like.`;

const X_LOGO = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.4l-5.8-7.58-6.64 7.58H.47l8.6-9.83L0 1.15h7.6l5.24 6.93zm-1.3 19.5h2.04L6.49 3.24H4.3z"/></svg>`;
const BLUESKY_LOGO = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 10.8C10.9 8.7 8 4.7 5.2 2.8 2.6.9 1.6 1.3.9 1.6.1 1.9 0 3.1 0 3.8c0 .7.4 5.6.6 6.5.8 2.7 3.7 3.7 6.4 3.4-3.9.6-7.4 2-2.8 7.1 5 5.2 6.9-1.1 7.8-4.3.9 3.2 2 9.3 7.7 4.3 4.3-4.3 1.2-6.5-2.7-7.1 2.7.3 5.6-.6 6.4-3.4.2-.8.6-5.8.6-6.5 0-.7-.1-1.9-.9-2.2-.7-.3-1.7-.6-4.3.2C16 4.7 13.1 8.7 12 10.8z"/></svg>`;
const COPY_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M8 3h11a2 2 0 0 1 2 2v11h-2V5H8zM4 7h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm0 2v11h11V9z"/></svg>`;

/** A starred repo as a tile: its owner's face, a label, its name, and one line under them. */
function repoTile(label: string, fullName: string, line: string): string {
  const owner = fullName.split("/")[0] ?? "";
  return `<a class="find" href="https://github.com/${escapeXml(fullName)}"><img src="https://github.com/${escapeXml(owner)}.png?size=96" alt="" width="48" height="48" loading="lazy"><small>${label}</small><b>${escapeXml(fullName)}</b>${line}</a>`;
}

/** The year's finds: the earliest, the oldest repo, and the smallest. */
function findTiles(stats: WrappedStats): string {
  const tiles: string[] = [];
  const early = stats.earlyFind;
  if (early) {
    const age = early.daysOld === 0 ? "★ on day 1" : `★ at day ${early.daysOld}`;
    tiles.push(repoTile("Earliest find", early.fullName, `<span class="grow"><span>${age}</span><i></i><span class="now">${compact(early.stars)} ★ now</span></span>`));
  }
  const oldest = stats.oldestDig;
  if (oldest) tiles.push(repoTile("Oldest dig", oldest.fullName, `<span class="grow"><span>made ${oldest.made}</span><i></i><span class="now">★ ${stats.year}</span></span>`));
  const small = stats.smallFind;
  if (small && small.fullName !== early?.fullName) tiles.push(repoTile("Smallest find", small.fullName, `<span class="grow"><span class="now">${compact(small.stars)} ★</span></span>`));
  return tiles.length ? `<div class="finds">${tiles.join("")}</div>` : "";
}

/** Into the card game, as the class the year's stars lean toward when there is one. */
function playButton(login: string, stats: WrappedStats): string {
  const type = stats.starType;
  if (!type) return `<a class="button" href="/run?me=${escapeXml(login)}">Or play a card battle with them</a>`;
  const klass = CLASSES[type.klass];
  return `<a class="button" href="/run?me=${escapeXml(login)}&amp;class=${type.klass}"><span class="dot" style="background:${klass.color}"></span>Play as a ${klass.label} →</a>`;
}

/** The page for a typed username's year, with the card and everything to share it. */
function yearPage(login: string, stats: WrappedStats): string {
  const path = `/wrapped/${login}`;
  const pageUrl = `${SITE_ORIGIN}${path}`;
  const svgUrl = `${SITE_ORIGIN}/api/card/wrapped.svg?user=${login}`;
  const line = summaryLine(stats);
  const post = `My ${stats.year} in GitHub stars: ${line} Yours: ${pageUrl.replace("https://", "")}`;
  const snippet = `[![${stats.year} in stars](${svgUrl})](${pageUrl})`;
  const shown = countText(stats);
  // The organizer reads someone's latest 500 stars, so a bigger year is "your stars".
  const sortText = stats.count > 0 && stats.count <= 500 && !stats.capped ? `Now sort these ${shown} stars into Lists →` : "Now sort your stars into Lists →";
  const body =
    `<h1>${escapeXml(login)}'s ${stats.year} in GitHub stars${stats.soFar ? " so far" : ""}</h1>` +
    `<img class="card" src="/api/card/wrapped.svg?user=${escapeXml(login)}" width="1200" height="630" alt="${escapeXml(`${login}'s ${stats.year} in GitHub stars: ${line}`)}">` +
    `<div class="share">` +
    `<a class="button icon" href="https://x.com/intent/tweet?text=${encodeURIComponent(post)}" aria-label="Post on X" title="Post on X">${X_LOGO}</a>` +
    `<a class="button icon" href="https://bsky.app/intent/compose?text=${encodeURIComponent(post)}" aria-label="Post on Bluesky" title="Post on Bluesky">${BLUESKY_LOGO}</a>` +
    `<button type="button" class="button" data-copy="${escapeXml(snippet)}" title="Copy the Markdown for your profile README">${COPY_ICON} README</button></div>` +
    findTiles(stats) +
    `<div class="next"><a class="button primary" href="/organize?user=${escapeXml(login)}">${escapeXml(sortText)}</a>${playButton(login, stats)}</div>` +
    makeYours();
  return page(
    {
      title: `${login}'s ${stats.year} in GitHub stars · Stard`,
      description: `${line} ${intro}`,
      path,
      image: `${SITE_ORIGIN}/api/card/wrapped.png?user=${login}`,
      alt: `${login}'s ${stats.year} in GitHub stars: ${shown} repos, stars by month, top languages, earliest find and how many are still alive`,
    },
    body,
  );
}

// A real card on the landing page, so people see what they get before typing a name.
const EXAMPLE_LOGIN = "armanckeser";
const example = `<a class="example" href="/wrapped/${EXAMPLE_LOGIN}"><img class="card" src="/api/card/wrapped.svg?user=${EXAMPLE_LOGIN}" width="1200" height="630" loading="lazy" alt="${EXAMPLE_LOGIN}'s ${WRAPPED_YEAR} in GitHub stars: repos starred, stars by month, top languages, earliest find and how many are still alive"></a>`;

const landingMeta = (path: string): Meta => ({
  title: `GitHub Wrapped ${WRAPPED_YEAR} for your stars · Stard`,
  description: intro,
  path,
  image: `${SITE_ORIGIN}/og.jpg`,
  alt: "Stard",
});

/** A page with a message in place of a year: no such user, or GitHub busy. */
function notePage(heading: string, text: string, typed: string): string {
  return page(landingMeta("/wrapped"), `<h1>${escapeXml(heading)}</h1><p class="lead">${escapeXml(text)}</p>${makeYours(typed)}`);
}

/** The answer for a GET under /wrapped, or null when the path isn't one of these pages. */
export async function wrappedPage(url: URL, deps: WrappedDeps): Promise<Response | null> {
  const match = WRAPPED_PAGE_PATH.exec(url.pathname);
  if (!match) return null;
  const typed = (match[1] ?? "").trim();
  if (!typed) {
    // The "Make yours" box sends ?user=; a typed "@name" works too.
    const asked = (url.searchParams.get("user") ?? "").trim().replace(/^@/, "");
    if (LOGIN.test(asked)) return Response.redirect(`${url.origin}/wrapped/${asked}`, 302);
    const body = `<h1>GitHub Wrapped ${WRAPPED_YEAR}, for your stars</h1><p class="lead">Your year in stars, on one card. Any username, no sign-in.</p>${makeYours(asked)}${example}`;
    return html(page(landingMeta("/wrapped"), body), 200);
  }
  const login = typed.replace(/^@/, "");
  if (!LOGIN.test(login)) return html(notePage("That isn't a GitHub username", `GitHub usernames are letters, digits and single hyphens.`, ""), 404);
  const year = await wrappedOf(login, url.origin, deps);
  if (year.kind === "missing") return html(notePage(`No GitHub user called ${login}`, "Check the spelling and try again.", login), 404);
  if (year.kind === "refused") return html(notePage(`${login}'s year isn't shown`, REFUSED, ""), 403);
  if (year.kind === "busy") return html(notePage("GitHub is busy", busyNote(year.until, deps.now), login), 503);
  if (year.kind === "failed") return html(notePage("GitHub didn't answer", "Try again in a minute.", login), 502);
  // One address per person: GitHub's spelling of the login.
  if (year.login !== login) return Response.redirect(`${url.origin}/wrapped/${year.login}`, 301);
  return html(yearPage(year.login, year.stats), 200);
}
