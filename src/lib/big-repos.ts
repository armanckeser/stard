import { daysQuiet, lengthOf, lifeOf, type Reading, type TasteRepo } from "./taste";

// Whether the big repos someone starred are safe: the story that is true for them, the repos to name
// in the picture, and where their names fit. And the oldest stars that are still going.

const NUMBER = new Intl.NumberFormat("en-US");
const BIG = 10_000;
const LESS_BIG = 1_000;

export const repoName = ({ full_name }: Pick<TasteRepo, "full_name">) => full_name.slice(full_name.indexOf("/") + 1);

export type BigStory<T> = {
  kind: "dead" | "quiet" | "alive" | "small";
  title: string;
  /** The repo the sentence opens with, when it is about one. */
  lead: T | null;
  line: string;
  /** The repos worth a name in the picture, the most surprising first. */
  named: T[];
};

export function bigStory<T extends TasteRepo>(repos: T[], { voice, now }: Reading): BigStory<T> | null {
  if (repos.length === 0) return null;
  const biggest = [...repos].sort((a, b) => b.stars - a.stars || a.full_name.localeCompare(b.full_name));
  const over = biggest[0].stars >= BIG ? BIG : LESS_BIG;
  const big = biggest.filter((repo) => repo.stars >= over);
  const dead = big.filter((repo) => lifeOf(repo, now) === "dead");
  const quiet = big.filter((repo) => lifeOf(repo, now) === "quiet");
  const ofBig = `of the ${NUMBER.format(big.length)} ${voice.who} starred with over ${NUMBER.format(over)} stars`;
  const others = (count: number, is: string, are: string) => (count === 0 ? "" : ` ${count} more ${ofBig} ${count === 1 ? is : are}.`);

  if (big.length === 0) {
    return { kind: "small", title: `${voice.who === "you" ? "You" : voice.who} starred the small ones`, lead: biggest[0], line: ` is the biggest, with ${NUMBER.format(biggest[0].stars)} ${biggest[0].stars === 1 ? "star" : "stars"}.`, named: biggest.slice(0, 3) };
  }
  if (dead.length > 0) {
    return { kind: "dead", title: "Big doesn't mean safe", lead: dead[0], line: ` has ${NUMBER.format(dead[0].stars)} stars and is dead.${others(dead.length - 1, "is dead too", "are dead too")}`, named: [...dead.slice(0, 3), ...quiet.slice(0, 2)] };
  }
  if (quiet.length > 0) {
    const days = daysQuiet(quiet[0].pushed_at, now);
    return { kind: "quiet", title: "Big can still go quiet", lead: quiet[0], line: ` has ${NUMBER.format(quiet[0].stars)} stars and ${days === Infinity ? "was never updated" : `no update in ${lengthOf(days)}`}.${others(quiet.length - 1, "is quiet too", "are quiet too")}`, named: quiet.slice(0, 5) };
  }
  return { kind: "alive", title: `Nothing big ${voice.who} starred is dead`, lead: null, line: `${big.length === 1 ? "The one repo" : `All ${NUMBER.format(big.length)} repos`} with over ${NUMBER.format(over)} stars had an update in the last six months.`, named: big.slice(0, 3) };
}

/** The stars given longest ago to repos updated in the last month. */
export function oldestGoing<T extends TasteRepo>(repos: T[], now: number, most = 3): T[] {
  return repos.filter((repo) => repo.starred_at && !repo.is_archived && daysQuiet(repo.pushed_at, now) < 31).sort((a, b) => a.starred_at!.localeCompare(b.starred_at!)).slice(0, most);
}

/* ---------- names in the picture ---------- */

export type Mark = { id: string; x: number; y: number; text: string };
export type Label = Mark & { anchor: "start" | "middle" | "end" };

const GAP = 11;
const LINE = 18;
/** The widest a letter of the label's font runs on average, so a name never meets its neighbour. */
const LETTER = 7.8;

type Box = { left: number; right: number; top: number; bottom: number };
const meet = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Each name beside its mark, on the first side where it covers no other name or named mark; one that fits nowhere is left out. */
export function placeLabels(marks: Mark[], bounds: { width: number; height: number }): Label[] {
  const placed: { label: Label; box: Box }[] = [];
  const dots = marks.map((mark) => ({ id: mark.id, box: { left: mark.x - 7, right: mark.x + 7, top: mark.y - 7, bottom: mark.y + 7 } }));
  for (const mark of marks) {
    const wide = mark.text.length * LETTER;
    const sides = [
      { anchor: "start" as const, x: mark.x + GAP, y: mark.y, left: mark.x + GAP },
      { anchor: "end" as const, x: mark.x - GAP, y: mark.y, left: mark.x - GAP - wide },
      { anchor: "middle" as const, x: mark.x, y: mark.y + LINE, left: mark.x - wide / 2 },
      { anchor: "middle" as const, x: mark.x, y: mark.y - LINE, left: mark.x - wide / 2 },
      { anchor: "end" as const, x: mark.x + GAP, y: mark.y - LINE, left: mark.x + GAP - wide },
      { anchor: "start" as const, x: mark.x - GAP, y: mark.y - LINE, left: mark.x - GAP },
      { anchor: "end" as const, x: mark.x + GAP, y: mark.y + LINE, left: mark.x + GAP - wide },
      { anchor: "start" as const, x: mark.x - GAP, y: mark.y + LINE, left: mark.x - GAP },
    ];
    for (const { anchor, x, y, left } of sides) {
      const box = { left, right: left + wide, top: y - LINE / 2, bottom: y + LINE / 2 };
      const inside = box.left >= 0 && box.right <= bounds.width && box.top >= 0 && box.bottom <= bounds.height;
      if (!inside || placed.some((other) => meet(other.box, box)) || dots.some((dot) => dot.id !== mark.id && meet(dot.box, box))) continue;
      placed.push({ label: { ...mark, x, y, anchor }, box });
      break;
    }
  }
  return placed.map(({ label }) => label);
}
