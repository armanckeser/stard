import { WRAPPED_FONTS, escapeXml, wrappedNoteCard } from "../../server/cards.ts";
import { wrappedAddress, wrappedTitle } from "../../server/previews.ts";
import { SITE_ORIGIN } from "../../server/site.ts";
import { WRAPPED_YEAR, countText, reachedBefore, summaryLine, wrappedStats, type StarEdge } from "../../server/wrapped.ts";
import { deckData, historyTargets, inYear, notOwn, positionsOf } from "../../server/wrapped-deck.ts";
import { findsIn, unreadFinds, type Find } from "../../server/finds.ts";
import { starStories, storyAbout, type OwnRepo } from "../../server/wrapped-stories.ts";
import { findsSvg, posterSvg, slideSvg, slidesOf, type Deck, type SlideId, type WrappedYear } from "../../server/wrapped-slides.ts";
import { gql } from "./battle.ts";
import { LOGIN, avatarData, svg } from "./cards.ts";
import { DAY, HOUR, cacheKeyFor, readThrough, type CacheDeps } from "./edge-cache.ts";
import { busyUntil } from "./github-budget.ts";
import { appPageAs, image, png, type OwnPage } from "./share.ts";
import { readHistories, type HistoryStore } from "./wrapped-history.ts";
import type { Site } from "./site.ts";

// "Your 2026 in stars": someone's year of public GitHub stars as slides, a card and the
// data the app's Wrapped page shows. Public stars only, read with the Worker's token; no sign-in.
//
//   /wrapped                               the app's page (src/routes/wrapped.tsx), with its own text and tags
//   /wrapped/<login>                       the app's page, with that person's year as its text and link preview
//   /api/wrapped/stats?user=<login>        the year as data, for that page and Home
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
export const WRAPPED_SLIDE_PATH = /^\/api\/card\/wrapped\/(type|taste|called|card|poster|finds)\.png$/;

/** At most this many pages of 100 stars are read; a year with more is shown as "1,000+". */
export const MAX_PAGES = 10;
const SUBREQUESTS = 50;
/** The user's avatar and the nine owners on the game card. */
const AVATARS = 10;
const STATS_LIFETIME = { fresh: DAY, keep: 7 * DAY };
// A drawn card is kept a shorter while than the stats it is drawn from, so it catches up within the hour.
const CARD_LIFETIME = { fresh: HOUR, keep: DAY };
const PNG_FONT = "Space Grotesk";

/** `blocked` is the block list of accounts that asked not to have their stars read (worker/src/no-play.ts); `histories` keeps star histories (worker/src/wrapped-history.ts). */
export type WrappedDeps = CacheDeps & { token: string; blocked?: ReadonlySet<string>; histories?: HistoryStore; site: Site };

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
        const body: Read = { login: read.login, avatar, stats, deck, lists: read.lists, ownerAvatars, stories, finds: findsIn(positions, deps.now), unread: unreadFinds(read.edges, read.login, histories) };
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

/** Someone's year as data, for their page and Home: the numbers the card draws, which slides there are, and the stories. */
export async function wrappedStatsResponse(url: URL, deps: WrappedDeps): Promise<Response> {
  return yearAsJson(url, deps, (year): WrappedYear => ({ login: year.login, stats: year.stats, slides: slidesOf(year), stories: (year.stories ?? []).map((story) => story.text) }));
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

/** Someone's finds, for their page (src/routes/finds.tsx) and Home. */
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

/** One slide as a PNG, or the link preview. */
export async function wrappedSlideResponse(slide: string, url: URL, deps: WrappedDeps): Promise<Response> {
  const login = url.searchParams.get("user") ?? "";
  if (!LOGIN.test(login) || deps.blocked?.has(login.toLowerCase())) return new Response("No such slide.", { status: 404 });
  return readThrough(
    cacheKeyFor(new URL(`${url.pathname}?user=${login}`, url.origin), true),
    async () => {
      const year = await wrappedOf(login, url.origin, deps);
      if (year.kind !== "ok") return new Response("No such slide.", { status: year.kind === "missing" ? 404 : 503, headers: { "Cache-Control": "no-store" } });
      if (slide === "finds") return image(await png(findsSvg(year.login, year.finds) ?? posterSvg(year)), 200, 3600);
      if (slide === "poster") return image(await png(posterSvg(year)), 200, 3600);
      if (!slidesOf(year).includes(slide as SlideId)) return new Response("No such slide.", { status: 404 });
      return image(await png(slideSvg(slide as SlideId, year)), 200, 3600);
    },
    CARD_LIFETIME,
    deps,
  );
}

const intro = `Every Wrapped sums up commits. This one sums up what you starred: your star type, the picks that took off after you found them, the repo you called early, and your game card.`;

/** What search engines and visitors without JavaScript read; the app (src/routes/wrapped_.$login.tsx) replaces it. */
const mainText = (heading: string, ...paragraphs: string[]) => `<h1>${escapeXml(heading)}</h1>${paragraphs.map((text) => `<p>${escapeXml(text)}</p>`).join("")}`;

/** The page at /wrapped: also what a year that can't be shown is filed under. */
const landing = (main: string, status = 200): OwnPage => ({
  address: wrappedAddress(),
  title: wrappedTitle(),
  says: intro,
  picture: `${SITE_ORIGIN}/og.jpg`,
  alt: "Stard",
  main,
  status,
});

function yearPage({ login, stats, stories = [] }: Deck): OwnPage {
  const line = summaryLine(stats);
  return {
    address: wrappedAddress(login),
    title: wrappedTitle(login),
    says: `${line} ${intro}`,
    picture: `${SITE_ORIGIN}/api/card/wrapped/poster.png?user=${login}`,
    alt: `${login}'s ${stats.year} in GitHub stars: ${countText(stats)} stars and the star type they add up to`,
    main: mainText(`${login}'s ${stats.year} in GitHub stars${stats.soFar ? " so far" : ""}`, line, ...stories.map((story) => storyAbout(story.text, login)), intro),
    status: 200,
  };
}

/** The answer for a GET under /wrapped, or null when the path isn't one of these pages. */
export async function wrappedPage(url: URL, deps: WrappedDeps): Promise<Response | null> {
  const match = WRAPPED_PAGE_PATH.exec(url.pathname);
  if (!match) return null;
  // The site's page for an address with no file of its own: /wrapped's would show its own screen first.
  const shown = (page: OwnPage, file = "/404.html") => appPageAs(page, new URL(file, url.origin), deps.site);
  const note = (heading: string, text: string, status: number) => shown(landing(mainText(heading, text), status));
  const typed = (match[1] ?? "").trim();
  if (!typed) {
    // Links made while the page had a form of its own send ?user=; a typed "@name" works too.
    const asked = (url.searchParams.get("user") ?? "").trim().replace(/^@/, "");
    if (LOGIN.test(asked)) return Response.redirect(`${url.origin}/wrapped/${asked}`, 302);
    // Its screen is drawn in the file, heading and all, so only what the screen doesn't say is added.
    return shown(landing(`<p>${escapeXml(intro)}</p>`), "/wrapped");
  }
  const login = typed.replace(/^@/, "");
  if (!LOGIN.test(login)) return note("That isn't a GitHub username", "GitHub usernames are letters, digits and single hyphens.", 404);
  const year = await wrappedOf(login, url.origin, deps);
  if (year.kind === "missing") return note(`No GitHub user called ${login}`, "Check the spelling and try again.", 404);
  if (year.kind === "refused") return note(`${login}'s year isn't shown`, REFUSED, 403);
  if (year.kind === "busy") return note("GitHub is busy", busyNote(year.until, deps.now), 503);
  if (year.kind === "failed") return note("GitHub didn't answer", "Try again in a minute.", 502);
  // One address per person: GitHub's spelling of the login.
  if (year.login !== login) return Response.redirect(`${url.origin}/wrapped/${year.login}`, 301);
  return shown(yearPage(year));
}
