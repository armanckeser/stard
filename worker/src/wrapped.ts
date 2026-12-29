import { WRAPPED_FONTS, escapeXml, wrappedNoteCard } from "../../server/cards.ts";
import { SITE_ORIGIN } from "../../server/site.ts";
import { WRAPPED_YEAR, countText, reachedBefore, summaryLine, wrappedStats, type StarEdge, type WrappedStats } from "../../server/wrapped.ts";
import { deckData, historyTargets, inYear, notOwn, positionsOf } from "../../server/wrapped-deck.ts";
import { earlyFinds, unreadFinds, type Find } from "../../server/early-finds.ts";
import { starStories, type OwnRepo } from "../../server/wrapped-stories.ts";
import { jobsFor } from "../../src/lib/navigation.ts";
import { earlySvg, posterSvg, slideSvg, slidesOf, type Deck, type SlideId } from "../../server/wrapped-slides.ts";
import { gql } from "./battle.ts";
import { LOGIN, avatarData, svg } from "./cards.ts";
import { DAY, HOUR, cacheKeyFor, readThrough, type CacheDeps } from "./edge-cache.ts";
import { busyUntil } from "./github-budget.ts";
import { image, png } from "./share.ts";
import { readHistories, type HistoryStore } from "./wrapped-history.ts";

// "Your 2026 in stars": someone's year of public GitHub stars as a card and a page to
// share it from. Public stars only, read with the Worker's token; no sign-in.
//
//   /wrapped                               a box to type a username in
//   /wrapped/<login>                       the page: the story deck, share buttons, a README snippet
//   /api/card/wrapped/<slide>.png?user=    one 1080x1920 slide, or poster.png for link previews
//   /api/card/wrapped.svg?user=<login>     the card, for a README
//   /api/card/wrapped.png?user=<login>     the card, for link previews (they don't take SVG)
//
// A year's stars are read once a day per data center, newest first, a page of 100 at a
// time until a page reaches back past January 1, and never more than MAX_PAGES pages.

export const WRAPPED_PAGE_PATH = /^\/wrapped(?:\/([^/]*))?\/?$/;
export const WRAPPED_CARD_PATH = /^\/api\/card\/wrapped\.(svg|png)$/;
export const WRAPPED_STATS_PATH = /^\/api\/wrapped\/stats$/;
export const WRAPPED_FINDS_PATH = /^\/api\/wrapped\/finds$/;
export const WRAPPED_SLIDE_PATH = /^\/api\/card\/wrapped\/(type|taste|called|card|poster|early)\.png$/;

/** At most this many pages of 100 stars are read; a year with more is shown as "1,000+". */
export const MAX_PAGES = 10;
const SUBREQUESTS = 50;
/** The user's avatar and the nine owners on the game card. */
const AVATARS = 10;
const STATS_LIFETIME = { fresh: DAY, keep: 7 * DAY };
// A drawn card is kept a shorter while than the stats it is drawn from, so it catches up within the hour.
const CARD_LIFETIME = { fresh: HOUR, keep: DAY };
const PNG_FONT = "Space Grotesk";
const REPO_URL = "https://github.com/armanckeser/stard";

/** `blocked` is the block list of accounts that asked not to have their stars read (worker/src/no-play.ts); `histories` keeps star histories (worker/src/wrapped-history.ts). */
export type WrappedDeps = CacheDeps & { token: string; blocked?: ReadonlySet<string>; histories?: HistoryStore };

type StarsPage = {
  user: {
    login: string;
    avatarUrl: string;
    lists?: { totalCount: number };
    repositories?: { nodes: OwnRepo[] };
    starredRepositories: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      edges: (StarEdge & { node: StarEdge["node"] & { isPrivate: boolean } })[];
    };
  } | null;
};

/** One page of someone's stars, newest first, and on the first page their newest repos. The login was checked against LOGIN, so the query keeps its shape. */
const starsQuery = (login: string, after: string | null) => `query { user(login: ${JSON.stringify(login)}) {
  login avatarUrl(size: 320) lists(first: 1) { totalCount }
  ${after ? "" : "repositories(first: 20, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { nameWithOwner createdAt description } }"}
  starredRepositories(first: 100, ${after ? `after: ${JSON.stringify(after)}, ` : ""}orderBy: { field: STARRED_AT, direction: DESC }) {
    pageInfo { hasNextPage endCursor }
    edges { starredAt node { nameWithOwner description isPrivate stargazerCount createdAt pushedAt isArchived primaryLanguage { name color } owner { login avatarUrl(size: 200) } } }
  }
} }`;

/** Someone's stars back to the start of `year`, or null when there is no such user. */
export async function readYear(token: string, login: string, year = WRAPPED_YEAR): Promise<{ login: string; avatarUrl: string; lists: number; own: OwnRepo[]; edges: StarEdge[]; capped: boolean; pages: number } | null> {
  const edges: StarEdge[] = [];
  let own: OwnRepo[] = [];
  let after: string | null = null;
  for (let page = 0; ; page++) {
    const data: StarsPage = await gql<StarsPage>(token, starsQuery(login, after));
    const user = data.user;
    if (!user) return null;
    if (user.repositories) own = user.repositories.nodes;
    const read: NonNullable<StarsPage["user"]>["starredRepositories"] = user.starredRepositories;
    edges.push(...read.edges.filter((edge) => !edge.node.isPrivate));
    const done = !read.pageInfo.hasNextPage || reachedBefore(read.edges, year);
    if (done || page === MAX_PAGES - 1) return { login: user.login, avatarUrl: user.avatarUrl, lists: user.lists?.totalCount ?? 0, own, edges, capped: !done, pages: page + 1 };
    after = read.pageInfo.endCursor;
  }
}

/** A year as it is kept: the deck, and the finds the app draws. */
type Read = Deck & { finds: Find[]; unread: number };

/** What a Wrapped read came to: the year, no such user, GitHub busy until a time, or GitHub not answering. */
type Outcome =
  | ({ kind: "ok" } & Read)
  | { kind: "missing" }
  | { kind: "refused" }
  | { kind: "busy"; until: number }
  | { kind: "failed" };

const noStore = (body: unknown, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Someone's year, read through the edge cache: GitHub is asked at most once a day per data center. */
async function wrappedOf(login: string, origin: string, deps: WrappedDeps): Promise<Outcome> {
  // Before the cache, so nothing read before the account asked is served after.
  if (deps.blocked?.has(login.toLowerCase())) return { kind: "refused" };
  const key = cacheKeyFor(new URL(`/api/wrapped/stats?v=6&user=${login}`, origin), true);
  const reply = await readThrough(
    key,
    async () => {
      // A year not read yet waits while the token's points are low, so the cards in READMEs keep working.
      const busy = busyUntil(deps.now);
      if (busy !== null) return noStore({ busyUntil: busy }, 503);
      try {
        const read = await readYear(deps.token, login);
        if (!read) return Response.json({ missing: true }, { status: 404 });
        // Cloudflare allows a Worker 50 subrequests a visit: the star pages, the avatars and a
        // few cache reads come first, and history gets what is left. D1 has its own allowance.
        const room = Math.max(0, SUBREQUESTS - read.pages - AVATARS - 6);
        const histories = await readHistories(deps.token, historyTargets(read.edges, read.login, deps.now), deps.now, room, deps.histories);
        const deck = deckData(read.edges, read.login, histories, deps.now);
        const [avatar, ...ownerAvatars] = await Promise.all([read.avatarUrl, ...deck.owners.map((o) => o.avatarUrl)].map(avatarData));
        const stats = wrappedStats(read.edges, deps.now, read.capped, WRAPPED_YEAR, read.login);
        const positions = positionsOf(notOwn(inYear(read.edges, WRAPPED_YEAR), read.login), histories);
        const stories = starStories({ edges: read.edges, login: read.login, positions, own: read.own, stats, now: deps.now });
        const body: Read = { login: read.login, avatar, stats, deck, lists: read.lists, ownerAvatars, stories, finds: earlyFinds(positions, deps.now), unread: unreadFinds(read.edges, read.login, histories) };
        return Response.json(body);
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
  return { kind: "ok", ...((await reply.json()) as Read) };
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
  return yearAsJson(url, deps, (year) => ({ login: year.login, stats: year.stats }));
}

async function yearAsJson(url: URL, deps: WrappedDeps, pick: (year: Read) => unknown): Promise<Response> {
  const login = url.searchParams.get("user") ?? "";
  if (!LOGIN.test(login)) return Response.json({ error: "Not a GitHub username." }, { status: 400 });
  const year = await wrappedOf(login, url.origin, deps);
  // The npx and self-hosted builds ask from an address of their own.
  const open = { "Access-Control-Allow-Origin": "*" };
  if (year.kind === "ok") return Response.json(pick(year), { headers: { ...open, "Cache-Control": "public, max-age=300" } });
  const status = year.kind === "missing" ? 404 : year.kind === "refused" ? 403 : year.kind === "busy" ? 503 : 502;
  return Response.json({ error: year.kind }, { status, headers: { ...open, "Cache-Control": "no-store" } });
}

/** Someone's early finds, for the Early finds page and Home. */
export async function wrappedFindsResponse(url: URL, deps: WrappedDeps): Promise<Response> {
  return yearAsJson(url, deps, (year) => ({ login: year.login, year: year.stats.year, finds: year.finds, unread: year.unread }));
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
      // The old landscape card is retired: READMEs and links that embed wrapped.svg/png get the deck's poster.
      if (year.kind === "ok") return new Response(null, { status: 302, headers: { Location: `${url.origin}/api/card/wrapped/poster.png?user=${year.login}`, "Cache-Control": "public, max-age=3600" } });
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
header nav{display:flex;gap:4px;margin-right:auto;overflow-x:auto;scrollbar-width:none}
header nav a{padding:10px;border-radius:8px;color:#8b949e;font-size:15px}
header nav a:hover,header nav a[aria-current]{color:#f2f0eb}
@media(max-width:719px){header{flex-wrap:wrap}header nav{order:1;flex-basis:100%;margin:0 -10px}}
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
form input{flex:1;min-width:180px;padding:12px;border-radius:8px;border:1px solid #262b31;background:#161a1f;color:#f2f0eb;font:inherit}
button{cursor:pointer;font:inherit}
form button{padding:10px 16px;border-radius:8px;border:1px solid #262b31;background:#161a1f;color:#f2f0eb;font-weight:700}
footer{margin-top:40px;color:#8b949e;font-size:14px}
.deck{display:flex;gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -16px 8px;padding:0 16px 8px}
.slide{flex:0 0 min(100%,360px);scroll-snap-align:center;margin:0}
.slide img{display:block;width:100%;height:auto;border-radius:12px}
.slide figcaption{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.slide .button{padding:10px 14px}
.stories{list-style:none;padding:0;margin:16px 0;display:grid;gap:10px}
.stories li{margin:0;padding:14px 16px;border:1px solid #262b31;border-radius:12px;background:#161a1f;font-size:17px;overflow-wrap:anywhere}
`;

// Copies the README snippet; the share links work without it.
const COPY_SCRIPT = `document.querySelectorAll("[data-copy]").forEach(function(b){b.addEventListener("click",function(){navigator.clipboard&&navigator.clipboard.writeText(b.dataset.copy).then(function(){b.title="Copied";b.style.borderColor="#2f9e7a";});});});`;

type Meta = { title: string; description: string; path: string; image: string; alt: string };

// Wrapped is a page of Insights; the other jobs open on their first page.
const JOB_LINKS = jobsFor("demo").map((job) => `<a href="${job.pages[0].path}"${job.id === "insights" ? ' aria-current="true"' : ""}>${job.label}</a>`).join("");

function page(meta: Meta, body: string, script = ""): string {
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
<style>${STYLE}</style></head><body><main><header><a href="/hub">★ stard</a><nav aria-label="Stard">${JOB_LINKS}</nav><a class="button star" href="${REPO_URL}">★ Star stard on GitHub</a></header>${body}
<footer>Public stars only, read from GitHub once a day. Months are counted in UTC. Stard is free and open source: <a href="${REPO_URL}">${REPO_URL.replace("https://", "")}</a></footer>
</main><script>${COPY_SCRIPT}${script}</script></body></html>`;
}

function html(body: string, status: number): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": status >= 500 ? "no-store" : "public, max-age=300", "X-Content-Type-Options": "nosniff" },
  });
}

const makeYours = (value = "") =>
  `<form action="/wrapped" method="get"><input name="user" value="${escapeXml(value)}" placeholder="GitHub username" aria-label="GitHub username" autocapitalize="off" autocomplete="off" spellcheck="false" required><button type="submit">See my year</button></form>`;

const intro = `Every Wrapped sums up commits. This one sums up what you starred: your star type, the picks that took off after you found them, the repo you called early, and your game card.`;

const X_LOGO = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.4l-5.8-7.58-6.64 7.58H.47l8.6-9.83L0 1.15h7.6l5.24 6.93zm-1.3 19.5h2.04L6.49 3.24H4.3z"/></svg>`;
const BLUESKY_LOGO = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 10.8C10.9 8.7 8 4.7 5.2 2.8 2.6.9 1.6 1.3.9 1.6.1 1.9 0 3.1 0 3.8c0 .7.4 5.6.6 6.5.8 2.7 3.7 3.7 6.4 3.4-3.9.6-7.4 2-2.8 7.1 5 5.2 6.9-1.1 7.8-4.3.9 3.2 2 9.3 7.7 4.3 4.3-4.3 1.2-6.5-2.7-7.1 2.7.3 5.6-.6 6.4-3.4.2-.8.6-5.8.6-6.5 0-.7-.1-1.9-.9-2.2-.7-.3-1.7-.6-4.3.2C16 4.7 13.1 8.7 12 10.8z"/></svg>`;
const COPY_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M8 3h11a2 2 0 0 1 2 2v11h-2V5H8zM4 7h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm0 2v11h11V9z"/></svg>`;

/** Into the card game, as the class the year's stars lean toward when there is one. */
function playHref(login: string, stats: WrappedStats): string {
  const type = stats.starType;
  return `/run?me=${escapeXml(login)}${type ? `&amp;class=${type.klass}` : ""}`;
}

const SLIDE_NAMES: Record<SlideId, string> = { type: "star type", taste: "taste", called: "early call", card: "game card" };

/** One slide as a PNG, or the link preview. */
export async function wrappedSlideResponse(slide: string, url: URL, deps: WrappedDeps): Promise<Response> {
  const login = url.searchParams.get("user") ?? "";
  if (!LOGIN.test(login) || deps.blocked?.has(login.toLowerCase())) return new Response("No such slide.", { status: 404 });
  return readThrough(
    cacheKeyFor(new URL(`${url.pathname}?user=${login}`, url.origin), true),
    async () => {
      const year = await wrappedOf(login, url.origin, deps);
      if (year.kind !== "ok") return new Response("No such slide.", { status: year.kind === "missing" ? 404 : 503, headers: { "Cache-Control": "no-store" } });
      if (slide === "early") return image(await png(earlySvg(year.login, year.finds) ?? posterSvg(year)), 200, 3600);
      if (slide === "poster") return image(await png(posterSvg(year)), 200, 3600);
      if (!slidesOf(year).includes(slide as SlideId)) return new Response("No such slide.", { status: 404 });
      return image(await png(slideSvg(slide as SlideId, year)), 200, 3600);
    },
    CARD_LIFETIME,
    deps,
  );
}

// Saves or shares a slide: the phone's share sheet with the picture when the browser
// can share files, else a download.
const SHARE_SCRIPT = `document.querySelectorAll("[data-share]").forEach(function(b){b.addEventListener("click",async function(){var u=b.dataset.share,n=b.dataset.name;try{var blob=await (await fetch(u)).blob();var f=new File([blob],n,{type:"image/png"});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],text:b.dataset.text});return;}}catch(e){if(e&&e.name==="AbortError")return;}var a=document.createElement("a");a.href=u;a.download=n;document.body.appendChild(a);a.click();a.remove();});});`;

/** The page for a typed username's year: the story deck and everything to share it. */
function yearPage(d: Deck): string {
  const { login, stats } = d;
  const path = `/wrapped/${login}`;
  const pageUrl = `${SITE_ORIGIN}${path}`;
  const svgUrl = `${SITE_ORIGIN}/api/card/wrapped/poster.png?user=${login}`;
  const line = summaryLine(stats);
  const post = `My ${stats.year} in GitHub stars: ${line} Yours: ${pageUrl.replace("https://", "")}`;
  const snippet = `[![${stats.year} in stars](${svgUrl})](${pageUrl})`;
  const shown = countText(stats);
  // The organizer reads someone's latest 500 stars, so a bigger year is "your stars".
  const sortText = stats.count > 0 && stats.count <= 500 && !stats.capped ? `Now sort these ${shown} stars into Lists →` : "Now sort your stars into Lists →";
  const slides = slidesOf(d)
    .map((id, i) => {
      const src = `/api/card/wrapped/${id}.png?user=${escapeXml(login)}`;
      const name = `stard-${login}-${i + 1}-${id}.png`;
      const play = id === "card" ? `<a class="button primary" href="${playHref(login, stats)}">Play your card ▶</a>` : "";
      return `<figure class="slide"><img src="${src}" width="1080" height="1920" ${i ? 'loading="lazy" ' : ""}alt="${escapeXml(`${login}'s ${stats.year} in stars, slide ${i + 1}: ${SLIDE_NAMES[id]}`)}"><figcaption>${play}<button type="button" class="button" data-share="${src}" data-name="${escapeXml(name)}" data-text="${escapeXml(post)}">Share</button><a class="button" href="${src}" download="${escapeXml(name)}">Save PNG</a></figcaption></figure>`;
    })
    .join("");
  const body =
    `<h1>${escapeXml(login)}'s ${stats.year} in GitHub stars${stats.soFar ? " so far" : ""}</h1>` +
    `<div class="deck">${slides}</div>` +
    // Right under the first card: most people here followed a friend's link.
    `<h2>Make yours</h2>${makeYours()}` +
    (d.stories?.length ? `<ul class="stories" aria-label="Star stories">${d.stories.map((story) => `<li>${escapeXml(story.text)}</li>`).join("")}</ul>` : "") +
    `<div class="share">` +
    `<a class="button icon" href="https://x.com/intent/tweet?text=${encodeURIComponent(post)}" aria-label="Post on X" title="Post on X">${X_LOGO}</a>` +
    `<a class="button icon" href="https://bsky.app/intent/compose?text=${encodeURIComponent(post)}" aria-label="Post on Bluesky" title="Post on Bluesky">${BLUESKY_LOGO}</a>` +
    `<button type="button" class="button" data-copy="${escapeXml(snippet)}" title="Copy the Markdown for your profile README">${COPY_ICON} README</button></div>` +
    `<div class="next"><a class="button primary" href="/organize?user=${escapeXml(login)}">${escapeXml(sortText)}</a></div>`;
  return page(
    {
      title: `${login}'s ${stats.year} in GitHub stars · Stard`,
      description: `${line} ${intro}`,
      path,
      image: `${SITE_ORIGIN}/api/card/wrapped/poster.png?user=${login}`,
      alt: `${login}'s ${stats.year} in GitHub stars: ${shown} stars and the star type they add up to`,
    },
    body,
    SHARE_SCRIPT,
  );
}

// A real card on the landing page, so people see what they get before typing a name.
const EXAMPLE_LOGIN = "armanckeser";
const example = `<a class="example" href="/wrapped/${EXAMPLE_LOGIN}"><img class="card" src="/api/card/wrapped/poster.png?user=${EXAMPLE_LOGIN}" width="1200" height="630" loading="lazy" alt="${EXAMPLE_LOGIN}'s ${WRAPPED_YEAR} in GitHub stars: repos starred, stars by month, top languages, earliest find and how many are still alive"></a>`;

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
  return html(yearPage(year), 200);
}
