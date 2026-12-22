import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { runPreviewCard, savedTeamCard, versusCard, wrappedCard, wrappedNoteCard, type ShareCard, type ShelfPlayer, type VersusSide } from "./cards.ts";
import { defaultCharacter } from "./character.ts";
import { posterSvg, slideSvg, type Deck } from "./wrapped-slides.ts";
import { wrappedStats } from "./wrapped.ts";

// The Worker draws its PNGs with these two fonts and no system ones (worker/src/share.ts), so a
// character neither has comes out as an empty box, while the same card as an SVG looks fine.
const FONTS = ["SpaceGrotesk-Bold", "ArchivoBlack-Regular"].map((name) => readFileSync(new URL(`../worker/src/${name}.ttf`, import.meta.url)));
const FONT = "Space Grotesk";

/** Whether a font's character map (its Windows Unicode table, format 4) gives `code` a glyph. */
function hasGlyph(font: Buffer, code: number): boolean {
  const tables = Array.from({ length: font.readUInt16BE(4) }, (_, i) => 12 + i * 16);
  const cmap = font.readUInt32BE(tables.find((at) => font.toString("latin1", at, at + 4) === "cmap")! + 8);
  const records = Array.from({ length: font.readUInt16BE(cmap + 2) }, (_, i) => cmap + 4 + i * 8);
  const map = cmap + font.readUInt32BE(records.find((at) => font.readUInt32BE(at) === 0x30001)! + 4);
  const size = font.readUInt16BE(map + 6); // two bytes a segment
  for (let end = map + 14; end < map + 14 + size; end += 2) {
    if (code > font.readUInt16BE(end)) continue;
    const start = end + size + 2;
    const first = font.readUInt16BE(start);
    if (code < first) return false;
    const delta = font.readUInt16BE(start + size);
    const rangeAt = start + size * 2;
    const range = font.readUInt16BE(rangeAt);
    const glyph = range === 0 ? code : font.readUInt16BE(rangeAt + range + (code - first) * 2);
    return glyph !== 0 && ((glyph + delta) & 0xffff) !== 0;
  }
  return false;
}

const drawable = (character: string) => FONTS.some((font) => hasGlyph(font, character.codePointAt(0)!));

/** The characters a picture draws as text that neither font has. */
function missingIn(svg: string): string[] {
  const drawn = [...svg.matchAll(/<text[^>]*>(.*?)<\/text>/gs)].map(([, inside]) => inside.replace(/<[^>]*>/g, "")).join("");
  expect(drawn).not.toBe("");
  return [...new Set(drawn)].filter((character) => !drawable(character));
}

const LONG = "a-really-long-repository-name-that-keeps-going-on";
const side = (login: string): VersusSide => ({ login, name: "Troy", klass: "Scout", tint: "#7c5cd6", look: defaultCharacter(login).look, avatar: null, team: [{ name: LONG, color: "#d9482b", shiny: true }] });
const card = (name: string): ShareCard => ({ name, cost: 5, sets: ["data", "paintball-league"], creature: null });
const player: ShelfPlayer = { login: "troybarnes", name: "Troy", klass: "Scout", look: defaultCharacter("troybarnes").look, avatar: null, cards: [card(LONG), card("paintball")] };

const NOW = Date.UTC(2026, 11, 2);
const stats = wrappedStats([{ starredAt: "2026-03-10T00:00:00Z", node: { nameWithOwner: `greendale/${LONG}`, stargazerCount: 41_200, createdAt: "2026-03-01T00:00:00Z", pushedAt: "2026-11-01T00:00:00Z", isArchived: false, primaryLanguage: { name: "Rust", color: "#dea584" } } }], NOW);
const capped = { ...stats, count: 1000, capped: true, starType: { klass: "scout" as const, fact: "9 early finds" } };
const deck: Deck = {
  login: "troybarnes",
  avatar: null,
  stats: capped,
  deck: {
    languageCount: 3,
    early: 9,
    taste: { passed: 1, grew: 3.2, bars: [{ name: `greendale/${LONG}`, then: 1200, now: 41_200, x: 34.3 }] },
    called: { kind: "curve", fullName: `greendale/${LONG}`, pct: 0.97, then: 1200, now: 41_200, at: NOW - 1000, points: [[NOW - 2000, 1000], [NOW, 41_200]] },
    owners: [],
  },
  lists: 4,
  ownerAvatars: [],
};
const launchDay: Deck = { ...deck, deck: { ...deck.deck, called: { kind: "day", fullName: `greendale/${LONG}`, days: 0, now: 41_200 } } };

describe("the share pictures' fonts", () => {
  test("have no star, so a picture draws one as a shape", () => {
    // What the check below rests on: it finds the character that once drew as a box.
    expect(missingIn("<text>★ 12k stars · …</text>")).toEqual(["★"]);
  });

  // Regression guarded: Wrapped's "★ 12k" was an empty box in the preview X and Slack show (#180).
  test.each([
    ["battle", versusCard(side("abed"), side("troy"), FONT, { winner: "a", left: 2 })],
    ["run", runPreviewCard(player, FONT)],
    ["run for anyone", runPreviewCard(null, FONT)],
    ["saved team", savedTeamCard(player, 5, 1, FONT)],
    ["Wrapped card", wrappedCard("troybarnes", null, capped, FONT)],
    ["empty Wrapped card", wrappedCard("troybarnes", null, wrappedStats([], NOW), FONT)],
    ["Wrapped note", wrappedNoteCard("troybarnes", "No GitHub user called troybarnes.", true, FONT)],
    ["star type slide", slideSvg("type", deck)],
    ["taste slide", slideSvg("taste", deck)],
    ["early call slide", slideSvg("called", deck)],
    ["launch day slide", slideSvg("called", launchDay)],
    ["game card slide", slideSvg("card", deck)],
    ["Wrapped poster", posterSvg(deck)],
  ])("have every character the %s picture writes", (_name, svg) => {
    expect(missingIn(svg)).toEqual([]);
  });
});
