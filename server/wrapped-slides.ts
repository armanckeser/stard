// The Wrapped story deck: four 1080x1920 slides of someone's 2026 stars, drawn as SVG
// for the Worker to turn into PNGs (worker/src/wrapped.ts), plus the 1200x630 link
// preview. One system: flat colour, Archivo Black at poster size, ink text at 7:1+.

import { CLASSES } from "./character.ts";
import { compact, escapeXml, star, wrap } from "./cards.ts";
import type { DeckData } from "./wrapped-deck.ts";
import type { Story } from "./wrapped-stories.ts";
import { drawCurves, isAhead, type Find } from "./finds.ts";
import { countText, type StarTypeId, type WrappedStats } from "./wrapped.ts";

export const SLIDE_IDS = ["type", "taste", "called", "card"] as const;
export type SlideId = (typeof SLIDE_IDS)[number];

const W = 1080;
const H = 1920;
const DISPLAY = "Archivo Black";
const BODY = "Space Grotesk";
const PAPER = "#f5f1e8";
const CARD_INK = "#1b1d21";

type Colors = { bg: string; ink: string; dark?: string };
type TypeId = StarTypeId | "rookie";

// Every pair below measures 7:1 or more, ink on bg and bg on ink.
const TYPE_COLORS: Record<TypeId, Colors> = {
  collector: { bg: "#f5c542", ink: "#14110a" },
  scout: { bg: "#58d68d", ink: "#07160d" },
  specialist: { bg: "#b8a4ff", ink: "#120a2e" },
  veteran: { bg: "#ff8fa3", ink: "#1f0710" },
  archivist: { bg: "#d6cfc0", ink: "#16140f" },
  maintainer: { bg: "#c9f06a", ink: "#101806" },
  rookie: { bg: PAPER, ink: CARD_INK },
};
const TASTE: Colors = { bg: "#5ee08f", ink: "#05180c" };
// For a green star type, so two green slides never sit side by side.
const TASTE_ALT: Colors = { bg: "#f5c542", ink: "#14110a" };
const CALLED: Colors = { bg: "#ff9a4d", ink: "#1f0c00", dark: "#e0742a" };
const CARD: Colors = { bg: "#8fd0ff", ink: "#06131f" };

/** `stories` is absent on a year read before stories were told. */
export type Deck = { login: string; avatar: string | null; stats: WrappedStats; deck: DeckData; lists: number; ownerAvatars: (string | null)[]; stories?: Story[] };

/** What GET /api/wrapped/stats answers: the numbers, the slides there are to show, and the stories, told to the person ("you"). */
export type WrappedYear = { login: string; stats: WrappedStats; slides: SlideId[]; stories: string[] };

const typeOf = (stats: WrappedStats): TypeId => stats.starType?.klass ?? "rookie";
const typeName = (stats: WrappedStats) => CLASSES[typeOf(stats)].label.toUpperCase();

/** The friendly line under the star type. */
export function typeLine(stats: WrappedStats): string {
  if (stats.starType?.line) return stats.starType.line;
  if (stats.count === 0) return `No public stars in ${stats.year}${stats.soFar ? " yet. One star starts the deck" : ""}.`;
  return `${countText(stats)} ${stats.count === 1 ? "star" : "stars"}${stats.soFar ? " so far" : ""}. Every pick counts.`;
}

export function rarity(count: number): string {
  if (count >= 150) return "Legendary";
  if (count >= 100) return "Epic";
  if (count >= 50) return "Rare";
  return "Common";
}

/** The slides with something true to say, in order. */
export function slidesOf(d: Deck): SlideId[] {
  const out: SlideId[] = ["type"];
  if (d.deck.taste) out.push("taste");
  if (d.deck.called) out.push("called");
  if (d.stats.count > 0) out.push("card");
  return out;
}

type TextOpts = { font?: string; anchor?: "start" | "middle" | "end"; fill?: string; spacing?: number };
function text(x: number, y: number, size: number, value: string, o: TextOpts = {}): string {
  const font = o.font ?? BODY;
  return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="${font}" font-size="${size}" font-weight="${font === BODY ? 700 : 400}"${o.anchor ? ` text-anchor="${o.anchor}"` : ""}${o.fill ? ` fill="${o.fill}"` : ""}${o.spacing ? ` letter-spacing="${o.spacing}"` : ""}>${escapeXml(value)}</text>`;
}
/** Wrapped lines, each `lead` below the last; returns the markup and the y under the last line. */
function lines(x: number, y: number, size: number, value: string, width: number, max: number, lead: number, o: TextOpts = {}): [string, number] {
  const ls = wrap(value, width, max);
  return [ls.map((l, i) => text(x, y + i * lead, size, l, o)).join(""), y + (ls.length - 1) * lead];
}
// Archivo Black runs about 0.74em a capital; a poster word is sized to fit its width.
const fitDisplay = (value: string, width: number, max: number) => Math.min(max, Math.floor(width / (value.length * 0.74)));

function svg(w: number, h: number, c: Colors, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${c.bg}"/><g fill="${c.ink}">${body}</g></svg>`;
}
// Space Grotesk has no ★, so the star is drawn, its left edge at `x`.
const starMark = (x: number, y: number, size: number, fill?: string) => `<polygon points="${star(x + size * 0.42, y - size * 0.36, size * 0.42)}"${fill ? ` fill="${fill}"` : ""}/>`;
/** "★ stard · 2026", right-aligned at `x`. */
const brand = (x: number, y: number, size: number) => starMark(x - size * 0.5 * 12 - size * 1.05, y, size) + text(x, y, size, "stard · 2026", { anchor: "end" });

function frame(login: string, c: Colors, body: string, footer: { fill?: string; y?: number } = {}): string {
  const url = `stard.armanckeser.com/wrapped/${login}`;
  const size = Math.min(32, Math.floor(760 / (url.length * 0.58)));
  return svg(W, H, c, text(80, 130, 34, `@${login}`) + brand(1000, 130, 34) + body + text(540, footer.y ?? 1812, size, url, { anchor: "middle", fill: footer.fill ?? c.ink }));
}
function kicker(value: string): string {
  return text(80, 232, 34, value, { spacing: 5 });
}
function avatarCircle(id: string, cx: number, cy: number, r: number, href: string | null, ring: string, ringWidth: number): string {
  const img = href ? `<image href="${href}" x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" clip-path="url(#${id})" preserveAspectRatio="xMidYMid slice"/>` : "";
  return `<clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath><circle cx="${cx}" cy="${cy}" r="${r + ringWidth}" fill="${ring}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#00000022"/>${img}`;
}

const typeColors = (stats: WrappedStats) => TYPE_COLORS[typeOf(stats)];
const tasteColors = (stats: WrappedStats) => (["scout", "maintainer"].includes(typeOf(stats)) ? TASTE_ALT : TASTE);

function typeSlide(d: Deck): string {
  const c = typeColors(d.stats);
  const name = typeName(d.stats);
  const size = Math.min(250, fitDisplay(name, 960, 250));
  const count = countText(d.stats);
  const countSize = fitDisplay(count, 860, 400);
  const [line, under] = lines(80, 200 + size * 1.8 + 70, 52, typeLine(d.stats), 31, 4, 62);
  const avatarY = Math.max(980, under + 200);
  return frame(
    d.login,
    c,
    `<circle cx="540" cy="1460" r="500"/>` +
      text(66, 200 + size * 0.8, size, "THE", { font: DISPLAY }) +
      text(66, 200 + size * 1.7, size, name, { font: DISPLAY }) +
      line +
      avatarCircle("me", 540, avatarY, 150, d.avatar, c.bg, 14) +
      text(540, 1180 + countSize * 0.82, countSize, count, { font: DISPLAY, anchor: "middle", fill: c.bg }) +
      text(540, 1636, 44, `${d.stats.count === 1 ? "star" : "stars"} in ${d.stats.year}`, { anchor: "middle", fill: c.bg }),
    { fill: c.bg, y: 1750 },
  );
}

const shortName = (fullName: string) => fullName.split("/")[1] ?? fullName;
const times = (x: number) => (x >= 10 ? `${Math.round(x)}x` : `${x.toFixed(1)}x`);
const plain = (n: number) => n.toLocaleString("en-US");

function tasteSlide(d: Deck): string {
  const t = d.deck.taste!;
  const c = tasteColors(d.stats);
  const top = t.bars[0];
  const big = t.passed >= 2 ? String(t.passed) : times(top.x);
  const bigSize = big.length <= 2 ? 380 : fitDisplay(big, 520, 260);
  const head = t.passed >= 2 ? "OF YOUR PICKS PASSED 10K STARS AFTER YOU FOUND THEM." : `${shortName(top.name).toUpperCase()} GREW ${big} SINCE YOUR STAR.`;
  const sub = t.passed >= 2 ? `Together they grew ${times(t.grew)} since you starred them.` : `${plain(top.then)} stars then, ${plain(top.now)} now.`;
  const [headSvg, headEnd] = lines(80, 880, 72, head, 19, 4, 70, { font: DISPLAY });
  const [subSvg] = lines(80, headEnd + 70, 40, sub, 42, 2, 48);
  const mx = top.x;
  const rows = t.bars.map((b, i) => {
    const y = 1760 - (t.bars.length - i) * 125;
    const w = Math.max(0.18, b.x / mx) * 920;
    return (
      text(80, y + 50, 56, wrap(shortName(b.name), 16, 1)[0]) +
      text(1000, y + 50, 56, `${compact(b.then)} → ${compact(b.now)}`, { anchor: "end" }) +
      `<rect x="80" y="${y + 64}" width="${w.toFixed(1)}" height="52"/>` +
      text(80 + w - 16, y + 104, 40, times(b.x), { font: DISPLAY, anchor: "end", fill: c.bg })
    );
  });
  return frame(
    d.login,
    c,
    `<circle cx="860" cy="450" r="300"/>` +
      text(820, 450 + bigSize * 0.36, bigSize, big, { font: DISPLAY, anchor: "middle", fill: c.bg }) +
      kicker("YOUR TASTE") +
      headSvg +
      subSvg +
      rows.join(""),
  );
}

function calledSlide(d: Deck): string {
  const called = d.deck.called!;
  const c = CALLED;
  if (called.kind === "day") {
    const day = `DAY ${called.days}`;
    const now = compact(called.now);
    const when = called.days === 0 ? "on launch day" : `${called.days} ${called.days === 1 ? "day" : "days"} after launch`;
    const [sentence] = lines(540, 1490, 36, `You starred ${called.fullName} ${when}.`, 32, 3, 46, { anchor: "middle", fill: c.bg });
    return frame(
      d.login,
      c,
      kicker("EARLY CALL") +
        text(60, 540, fitDisplay(day, 960, 250), day, { font: DISPLAY }) +
        `<circle cx="540" cy="1270" r="500"/>` +
        text(540, 1270 + 20, fitDisplay(now, 760, 400), now, { font: DISPLAY, anchor: "middle", fill: c.bg }) +
        text(540, 1400, 48, "stars today", { anchor: "middle", fill: c.bg }) +
        sentence,
    );
  }
  const pct = `${(called.pct * 100).toFixed(1)}%`;
  const [sub] = lines(80, 720, 44, `of ${called.fullName}'s stargazers. You starred at ${plain(called.then)}. ${plain(called.now)} now.`, 40, 3, 54);
  const top = 900;
  const bottom = 1720;
  const pts = called.points;
  const t0 = pts[0][0];
  const t1 = pts[pts.length - 1][0];
  const ymax = called.now * 1.08;
  const X = (t: number) => (t1 > t0 ? ((t - t0) / (t1 - t0)) * W : 0);
  const Y = (v: number) => bottom - (v / ymax) * (bottom - top - 40);
  const path = pts.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join("");
  const px = Math.min(1020, Math.max(60, X(called.at)));
  const py = Y(called.then);
  const label = `YOU, AT ${compact(called.then)}`;
  const boxW = label.length * 34 + 48;
  const bx = Math.min(px + 30, W - boxW - 20);
  return frame(
    d.login,
    c,
    kicker("EARLY CALL") +
      text(66, 400, 150, "AHEAD OF", { font: DISPLAY }) +
      text(60, 640, fitDisplay(pct, 980, 260), pct, { font: DISPLAY }) +
      sub +
      `<path d="${path}L${X(t1).toFixed(1)} ${bottom}L${X(t0).toFixed(1)} ${bottom}Z" fill="${c.dark}"/>` +
      `<path d="${path}" fill="none" stroke="${c.ink}" stroke-width="12" stroke-linejoin="round"/>` +
      `<line x1="${px}" y1="${py}" x2="${px}" y2="${py - 230}" stroke="${c.ink}" stroke-width="6"/>` +
      `<rect x="${bx}" y="${py - 330}" width="${boxW}" height="110"/>` +
      text(bx + 24, py - 258, 46, label, { font: DISPLAY, fill: c.bg }) +
      `<circle cx="${px}" cy="${py}" r="26"/>` +
      text(980, Y(called.now) - 30, 52, compact(called.now), { font: DISPLAY, anchor: "end" }) +
      starMark(992, Y(called.now) - 30, 48),
  );
}

function cardSlide(d: Deck): string {
  const c = CARD;
  const tc = typeColors(d.stats).bg;
  const pill = rarity(d.stats.count);
  const pillW = pill.length * 18 + 44;
  const starText = countText(d.stats);
  const starW = starText.length * 25 + 80;
  const title = `THE ${typeName(d.stats)}`;
  const room = 840 - pillW - starW - 32;
  const oneLine = title.length * 0.74 * 68 <= room;
  const titleSvg = oneLine
    ? text(120 + pillW + 16, 300, 68, title, { font: DISPLAY, fill: CARD_INK })
    : text(120 + pillW + 16, 272, 52, "THE", { font: DISPLAY, fill: CARD_INK }) + text(120 + pillW + 16, 322, Math.min(52, fitDisplay(typeName(d.stats), room, 52)), typeName(d.stats), { font: DISPLAY, fill: CARD_INK });
  const cell = (840 - 44 - 32) / 3;
  const tiles = Array.from({ length: 9 }, (_, i) => {
    const x = 120 + 22 + (i % 3) * (cell + 16);
    const y = 350 + 22 + Math.floor(i / 3) * (cell + 16);
    const href = d.ownerAvatars[i];
    const clip = `<clipPath id="o${i}"><rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="20"/></clipPath>`;
    const img = href ? `<image href="${href}" x="${x}" y="${y}" width="${cell}" height="${cell}" clip-path="url(#o${i})" preserveAspectRatio="xMidYMid slice"/>` : "";
    return `${clip}<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="20" fill="${href ? "#ffffff" : "#00000018"}"/>${img}<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="20" fill="none" stroke="${CARD_INK}" stroke-width="5"/>`;
  }).join("");
  const stats: [string, number][] = [
    ["STARS", d.stats.count],
    ["LANGS", d.deck.languageCount],
    ["EARLY", d.deck.early],
    ["LISTS", d.lists],
  ];
  const boxW = (840 - 36) / 4;
  const statSvg = stats
    .map(([l, v], i) => {
      const x = 120 + i * (boxW + 12);
      return `<rect x="${x}" y="1210" width="${boxW}" height="116" rx="14" fill="none" stroke="${CARD_INK}" stroke-width="4"/>` + text(x + boxW / 2, 1246, 24, l, { anchor: "middle", fill: CARD_INK, spacing: 1.5 }) + text(x + boxW / 2, 1310, 58, compact(v), { font: DISPLAY, anchor: "middle", fill: CARD_INK });
    })
    .join("");
  const [line] = lines(120, 1384, 34, typeLine(d.stats), 46, 3, 44, { fill: CARD_INK });
  return frame(
    d.login,
    c,
    `<rect x="60" y="180" width="960" height="1380" rx="44" fill="${tc}" stroke="${c.ink}" stroke-width="8"/>` +
      `<rect x="94" y="214" width="892" height="1312" rx="24" fill="${PAPER}" stroke="${c.ink}" stroke-width="6"/>` +
      `<rect x="120" y="258" width="${pillW}" height="56" rx="28" fill="${CARD_INK}"/>` +
      text(120 + pillW / 2, 297, 30, pill, { anchor: "middle", fill: PAPER }) +
      titleSvg +
      `<rect x="${960 - starW}" y="254" width="${starW}" height="64" rx="32" fill="${CARD_INK}"/>` +
      starMark(960 - starW + 20, 302, 38, "#ffd84d") +
      text(940, 301, 42, starText, { anchor: "end", fill: "#ffd84d" }) +
      `<rect x="120" y="350" width="840" height="840" rx="16" fill="${tc}" stroke="${CARD_INK}" stroke-width="6"/>` +
      tiles +
      `<rect x="138" y="1130" width="344" height="46" rx="10" fill="${CARD_INK}"/>` +
      text(156, 1162, 28, "Your top repos' owners", { fill: PAPER }) +
      statSvg +
      line +
      `<rect x="180" y="1610" width="720" height="120" rx="60"/>` +
      text(510, 1690, 52, "PLAY YOUR CARD", { font: DISPLAY, anchor: "middle", fill: c.bg }) +
      `<polygon points="842,1648 842,1692 878,1670" fill="${c.bg}"/>`,
  );
}

export function slideSvg(id: SlideId, d: Deck): string {
  if (id === "taste") return tasteSlide(d);
  if (id === "called") return calledSlide(d);
  if (id === "card") return cardSlide(d);
  return typeSlide(d);
}

/** The link preview: slide 1 laid out at 1200x630. */
/**
 * The link preview for someone's early finds, 1200x630: how many repos they starred before most people did,
 * over those repos' curves. Nothing for someone with none, whose link shows the poster.
 */
export function findsSvg(login: string, finds: Find[]): string | null {
  const ahead = finds.filter(isAhead).length;
  if (ahead === 0) return null;
  const { curves, x, y } = drawCurves(finds, { left: 440, top: 150, right: 1140, bottom: 535 }, 1);
  const best = curves[0];
  const drawn = [...curves].reverse().map((curve) => `<polyline points="${curve.after}" fill="none" stroke="${CALLED.ink}" stroke-width="${curve === best ? 9 : 3}" stroke-linejoin="round" opacity="${curve === best ? 1 : 0.38}"/>`).join("");
  return svg(
    1200,
    630,
    CALLED,
    drawn +
      `<circle cx="${x(0)}" cy="${y(1)}" r="13"/><circle cx="${best.end.x}" cy="${best.end.y}" r="11"/>` +
      text(best.end.x, best.end.y - 26, 30, `${shortName(best.find.fullName)} ${times(best.find.now / best.find.then)}`, { anchor: "end" }) +
      text(60, 70, 28, `@${login}`) +
      brand(1160, 70, 28) +
      text(52, 290, 180, String(ahead), { font: DISPLAY }) +
      text(56, 360, 56, ahead === 1 ? "EARLY FIND" : "EARLY FINDS", { font: DISPLAY }) +
      text(60, 415, 30, "starred before most people did") +
      text(60, 590, 24, "See yours: stard.armanckeser.com/finds"),
  );
}

export function posterSvg(d: Deck): string {
  const c = typeColors(d.stats);
  const name = typeName(d.stats);
  const size = fitDisplay(name, 600, 130);
  const count = countText(d.stats);
  const [line] = lines(60, 130 + size * 1.8 + 50, 34, typeLine(d.stats), 34, 3, 42);
  return svg(
    1200,
    630,
    c,
    text(60, 70, 28, `@${d.login}`) +
      text(60, 130 + size * 0.8, size, "THE", { font: DISPLAY }) +
      text(60, 130 + size * 1.7, size, name, { font: DISPLAY }) +
      line +
      text(60, 590, 24, `stard.armanckeser.com/wrapped/${d.login}`) +
      `<circle cx="960" cy="420" r="280"/>` +
      avatarCircle("me", 960, 185, 90, d.avatar, c.bg, 10) +
      text(960, 470, fitDisplay(count, 420, 200), count, { font: DISPLAY, anchor: "middle", fill: c.bg }) +
      text(960, 540, 30, `${d.stats.count === 1 ? "star" : "stars"} in ${d.stats.year}`, { anchor: "middle", fill: c.bg }) +
      brand(1160, 70, 28),
  );
}
