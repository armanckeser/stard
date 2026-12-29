import { Resvg, initWasm } from "@resvg/resvg-wasm";
import wasm from "@resvg/resvg-wasm/index_bg.wasm";
import { TYPE_COLOR, runPreviewCard, versusCard, type ShareCard, type ShelfPlayer, type VersusSide } from "../../server/cards.ts";
import { CLASSES, type Character } from "../../server/character.ts";
import { creatureRecipe } from "../../server/creature-recipe.ts";
import { priceOf, type RunFighter } from "../../server/run/rules.ts";
import { setsOf } from "../../server/run/sets.ts";
import { battle, instantSeed } from "../../server/battle.ts";
import { NoSuchUser, battleDay, battleSides, evened, teamFor, withRunCards, type Team } from "./battle.ts";
import { LOGIN, avatarData } from "./cards.ts";
import font from "./SpaceGrotesk-Bold.ttf";
import display from "./ArchivoBlack-Regular.ttf";

// What a battle link looks like when it is shared (Slack, X, Discord, iMessage).
// Those read a page's tags without running it, and the app is one static page, so
// the Worker stands in front of /battle and writes the tags for the two usernames
// in the address. The picture they point at is drawn here too: link previews don't
// take SVG, so the card is turned into a PNG.
//
//   /battle?a=<login>&b=<login>[&d=<day>][&play=1]      the app's page, with this battle's tags
//   /api/card/versus.png?a=<login>&b=<login>[&d=<day>]  the picture; with a day, the winner too

export const VERSUS_PATH = /^\/api\/card\/versus\.png$/;
export const SHARE_PATH = /^\/battle\/?$/;

const CACHE_SECONDS = 3600;
const FONT_FAMILY = "Space Grotesk";

let ready: Promise<void> | undefined;

export async function png(svg: string): Promise<Uint8Array> {
  await (ready ??= initWasm(wasm));
  const drawn = new Resvg(svg, { font: { fontBuffers: [new Uint8Array(font), new Uint8Array(display)], loadSystemFonts: false, defaultFontFamily: FONT_FAMILY } }).render();
  const bytes = drawn.asPng();
  drawn.free();
  return bytes;
}

async function sideOf(team: Team): Promise<VersusSide> {
  // GitHub serves avatars at any size; the card shows this one large.
  const avatar = team.avatarUrl ? await avatarData(team.avatarUrl.replace(/([?&]s=)\d+/, "$1240")) : null;
  return {
    login: team.login,
    name: team.character.name,
    klass: CLASSES[team.character.klass].label,
    // A side is tinted with its class colour; a rookie has none, so the ace's type colours the side.
    tint: team.character.klass === "rookie" && team.team[0] ? TYPE_COLOR[team.team[0].type] : CLASSES[team.character.klass].color,
    look: team.character.look,
    avatar,
    team: team.team.map((fighter) => ({ name: fighter.fullName.split("/")[1] ?? fighter.fullName, color: TYPE_COLOR[fighter.type], shiny: fighter.shiny })),
  };
}

export function image(bytes: Uint8Array, status: number, cacheSeconds: number): Response {
  return new Response(bytes, {
    status,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": cacheSeconds > 0 ? `public, max-age=${cacheSeconds}` : "no-store",
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

// With `d`, the battle link names its day, so the fight is settled and the picture shows the winner.
export async function versusResponse(params: URLSearchParams, token: string): Promise<Response> {
  const loginA = params.get("a") ?? "";
  const loginB = params.get("b") ?? "";
  if (!LOGIN.test(loginA) || !LOGIN.test(loginB)) return new Response("A battle needs two GitHub usernames.", { status: 400 });
  const pinned = params.get("d");
  const day = battleDay(pinned, Date.now());
  if (!day) return new Response("A battle's date reads like 2026-11-26 and can't be later than today.", { status: 400 });
  try {
    const { sides, drawAt } = await battleSides(token, loginA, loginB, day);
    const [a, b] = evened(...sides);
    const [left, right] = await Promise.all([sideOf(a), sideOf(b)]);
    const fight = pinned ? battle(a.team, b.team, instantSeed(a, b, drawAt)) : null;
    const result = fight?.winner ? { winner: fight.winner, left: fight.standing[fight.winner] } : undefined;
    return image(await png(versusCard(left, right, FONT_FAMILY, result)), 200, CACHE_SECONDS);
  } catch (error) {
    if (error instanceof NoSuchUser) return new Response(`No GitHub user called ${error.message}.`, { status: 404 });
    console.error(error);
    return new Response("The picture couldn't be drawn.", { status: 502 });
  }
}

const attribute = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The app's own page for /battle, with the link-preview tags of the battle in its address. */
export async function sharePage(request: Request, url: URL): Promise<Response> {
  const a = url.searchParams.get("a") ?? "";
  const b = url.searchParams.get("b") ?? "";
  if (!LOGIN.test(a) || !LOGIN.test(b)) {
    const page = await fetch(request);
    // The static host answers a deep link with its fallback page and a 404; the page is the app, so it is a 200.
    return (page.headers.get("Content-Type") ?? "").includes("text/html") ? new Response(page.body, { status: 200, headers: page.headers }) : page;
  }

  // A day the picture would refuse is left out, so the preview still shows the two teams.
  const given = url.searchParams.get("d");
  const d = given && battleDay(given, Date.now()) === given ? given : null;
  const query = `a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}${d ? `&d=${encodeURIComponent(d)}` : ""}`;
  return pageWithPreview(request, {
    // A preview opens the fight itself (play=1), with no team screen first.
    address: `${url.origin}/battle?${query}&play=1`,
    title: `${a} vs ${b} · Stard battle`,
    says: d ? `${a}'s GitHub repos against ${b}'s, as cards. See who won, then pick your own matchup.` : `${a}'s GitHub repos against ${b}'s, as cards. Watch the battle or start your own.`,
    picture: `${url.origin}/api/card/versus.png?${query}`,
    alt: d ? `${a} and ${b}, each with a team of repo cards, and the winner of the battle marked in gold` : `${a} and ${b}, each with a team of repo cards, facing each other`,
  });
}

// A run link is shared the same way: the Worker stands in front of /run too.
//
//   /run?me=<login>              the app's page, with tags for a run with that player's stars
//   /run                         the app's page, with tags for a run with anyone's stars
//   /api/card/run.png?me=<login> the picture (no `me`: the picture for anyone)

export const RUN_PICTURE_PATH = /^\/api\/card\/run\.png$/;
export const RUN_SHARE_PATH = /^\/run\/?$/;

/** A run's cards as a share picture draws them, each with its creature. */
export function shareCards(fighters: RunFighter[]): ShareCard[] {
  return fighters.map((fighter) => ({
    name: fighter.fullName.split("/")[1] ?? fighter.fullName,
    cost: priceOf(fighter.card.rarity),
    sets: setsOf(fighter.card),
    creature: creatureRecipe(fighter),
  }));
}

/** A player as a share picture draws them: their trainer, avatar and cards. */
export async function shelfPlayer(login: string, avatarUrl: string | null, character: Character, fighters: RunFighter[]): Promise<ShelfPlayer> {
  // GitHub serves avatars at any size; the picture shows this one large.
  const avatar = avatarUrl ? await avatarData(avatarUrl.replace(/([?&]s=)\d+/, "$1240")) : null;
  return { login, name: character.name, klass: CLASSES[character.klass].label, look: character.look, avatar, cards: shareCards(fighters) };
}

export async function runPictureResponse(params: URLSearchParams, token: string): Promise<Response> {
  const login = params.get("me");
  if (login === null) return image(await png(runPreviewCard(null, FONT_FAMILY)), 200, CACHE_SECONDS);
  if (!LOGIN.test(login)) return new Response("A run needs a GitHub username.", { status: 400 });
  try {
    const player = withRunCards(await teamFor(token, login, Date.now()));
    return image(await png(runPreviewCard(await shelfPlayer(player.login, player.avatarUrl, player.character, player.team.slice(0, 4)), FONT_FAMILY)), 200, CACHE_SECONDS);
  } catch (error) {
    if (error instanceof NoSuchUser) return new Response(`No GitHub user called ${error.message}.`, { status: 404 });
    console.error(error);
    return new Response("The picture couldn't be drawn.", { status: 502 });
  }
}

type Preview = { address: string; title: string; says: string; picture: string; alt: string };

const previewTags = ({ address, title, says, picture, alt }: Preview): string =>
  [
    ["property", "og:type", "website"],
    ["property", "og:url", address],
    ["property", "og:title", title],
    ["property", "og:description", says],
    ["property", "og:image", picture],
    ["property", "og:image:width", "1200"],
    ["property", "og:image:height", "630"],
    ["property", "og:image:alt", alt],
    ["name", "twitter:card", "summary_large_image"],
    ["name", "twitter:title", title],
    ["name", "twitter:description", says],
    ["name", "twitter:image", picture],
  ].map(([kind, key, value]) => `<meta ${kind}="${key}" content="${attribute(value)}" />`).join("");

const isHtml = (page: Response) => (page.headers.get("Content-Type") ?? "").includes("text/html");

/** `page` with the tags of `preview` in place of its own, and `head` added after them. */
const rewriter = (preview: Preview, head = "") =>
  new HTMLRewriter()
    .on('meta[property^="og:"], meta[name^="twitter:"]', { element: (element) => void element.remove() })
    .on("title", { element: (element) => void element.setInnerContent(preview.title) })
    .on("head", { element: (element) => void element.append(previewTags(preview) + head, { html: true }) });

/** The app's own page with the link-preview tags of `preview` in place of its own. */
async function pageWithPreview(request: Request, preview: Preview): Promise<Response> {
  const page = await fetch(request);
  if (!isHtml(page)) return page;
  const headers = new Headers(page.headers);
  // The static host answers a deep link with its fallback page and a 404; the page is the app, so it is a 200.
  headers.set("Cache-Control", "public, max-age=300");
  return rewriter(preview).transform(new Response(page.body, { status: 200, headers }));
}

/** `address` is the page's canonical link too. `main` is the HTML read without JavaScript, which the app replaces. */
export type OwnPage = Preview & { main: string; status: number };

/** The app's page as a page of its own for search engines: `own`'s address, description and text, not only its preview. */
export async function appPageAs(own: OwnPage, shell: URL): Promise<Response> {
  // A fresh read, without the visitor's If-None-Match: a 304 from the static host would say nothing about this text.
  const page = await fetch(shell);
  if (!isHtml(page)) return page;
  const head = `<link rel="canonical" href="${attribute(own.address)}" /><meta name="description" content="${attribute(own.says)}" />`;
  return rewriter(own, head)
    .on('link[rel="canonical"], meta[name="description"]', { element: (element) => void element.remove() })
    .on("#root > main", { element: (element) => void element.setInnerContent(own.main, { html: true }) })
    .transform(
      new Response(page.body, {
        status: own.status,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": own.status >= 500 ? "no-store" : "public, max-age=300", "X-Content-Type-Options": "nosniff" },
      }),
    );
}

/** The app's page for /run, with the tags of a run with the player in its address. */
export function runSharePage(request: Request, url: URL): Promise<Response> {
  const me = url.searchParams.get("me") ?? "";
  const named = LOGIN.test(me);
  const query = named ? `?me=${encodeURIComponent(me)}` : "";
  return pageWithPreview(request, {
    address: `${url.origin}/run${query}`,
    title: named ? `Play Stard with ${me}'s stars` : "Play Stard with your GitHub stars",
    says: `Build a team from ${named ? `${me}'s` : "your"} GitHub stars and fight other teams. 5 wins finishes a run, 3 losses ends one. No sign-in.`,
    picture: `${url.origin}/api/card/run.png${query}`,
    alt: named ? `${me}'s trainer beside four of their repos as cards, under the words Play Stard` : "A blank card of each cost, 1 to 5 gold, under the words Play Stard",
  });
}

export const FINDS_SHARE_PATH = /^\/finds\/?$/;

/** The app's page for /finds, with the tags of the early finds of the user in its address. An address with no user is a plain page. */
export function findsSharePage(request: Request, url: URL): Promise<Response> {
  const user = url.searchParams.get("user") ?? "";
  if (!LOGIN.test(user)) return fetch(request);
  return pageWithPreview(request, {
    address: `${url.origin}/finds?user=${encodeURIComponent(user)}`,
    title: `${user}'s early finds on GitHub`,
    says: `The repos ${user} starred before most people did, and how each grew after. See yours: any username, no sign-in.`,
    picture: `${url.origin}/api/card/wrapped/finds.png?user=${encodeURIComponent(user)}`,
    alt: `The young repos ${user} starred, as lines that climb after the day of the star`,
  });
}
