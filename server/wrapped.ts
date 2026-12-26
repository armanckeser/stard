// "Your 2026 in stars": a year of someone's public GitHub stars, summed up. Pure: the
// starred edges GitHub returns in, the numbers the card and page show out. The Worker
// reads the edges and draws the card (worker/src/wrapped.ts, server/cards.ts).
//
// Every date is counted in UTC, so a star given at 23:30 on Dec 31 in New York is a
// 2027 star, the way GitHub's own timestamps put it.

/** The year Wrapped covers. Other years are out of scope. */
export const WRAPPED_YEAR = 2026;

const DAY_MS = 86_400_000;
/** A repo starred at most this many days after it was made is an early find. */
export const EARLY_DAYS = 30;
/** A repo pushed to within this many days, and not archived, is still alive. */
export const ALIVE_DAYS = 90;
/** A smallest find has more stars than this, so a friend's test repo isn't one. */
export const SMALL_FLOOR = 15;
/** Fewer stars than this in the year, and no star type is named: too few to say. */
export const TYPE_MIN = 10;

/** One starred repo, as `starredRepositories { edges { starredAt node { ... } } }` answers it. */
export type StarEdge = {
  starredAt: string;
  node: {
    nameWithOwner: string;
    description?: string | null;
    stargazerCount: number;
    createdAt: string;
    pushedAt: string | null;
    isArchived: boolean;
    primaryLanguage: { name: string; color: string | null } | null;
    owner?: { login: string; avatarUrl: string };
  };
};

export type WrappedLanguage = { name: string; color: string | null; count: number };
export type EarlyFind = { fullName: string; stars: number; daysOld: number };
/** The oldest repo starred in the year, and the year it was made. */
export type OldestDig = { fullName: string; stars: number; made: number };
/** The repo with the fewest stars starred in the year, above SMALL_FLOOR. */
export type SmallFind = { fullName: string; stars: number };

/** The game's classes (server/character.ts) a year of stars can lean toward. */
export const STAR_TYPES = ["scout", "veteran", "specialist", "collector", "archivist", "maintainer"] as const;
export type StarTypeId = (typeof STAR_TYPES)[number];
/** The class someone stars like, and the fact that earned it: "19 languages". */
export type StarType = { klass: StarTypeId; fact: string; line?: string };

/**
 * Where each class's measure sits for a typical starrer (the median) and a strong one
 * (the top tenth), from 96 real accounts' 2026 stars sampled on 2026-11-28. A year's
 * type is the class it beats typical by most, in steps of typical-to-strong. Measures:
 * scout, the share of stars on repos under 1,000 stars; veteran, on repos 8+ years old;
 * specialist, the top language's share; collector, languages per √stars (a plain count
 * grows with how much someone stars); archivist, the share archived or quiet for
 * ALIVE_DAYS; maintainer, the share on their own repos (set at 2% and 12%: in the
 * sample one or two self-stars already reached the top tenth).
 */
export const TYPICAL: Record<StarTypeId, [typical: number, strong: number]> = {
  scout: [0.5, 0.77],
  veteran: [0.06, 0.18],
  specialist: [0.3, 0.5],
  collector: [1.5, 1.87],
  archivist: [0.18, 0.41],
  maintainer: [0.02, 0.12],
};

export type WrappedStats = {
  year: number;
  /** Stars given in the year, or the most that were read when `capped`. */
  count: number;
  /** More stars than were read: the count is shown as "1,000+". */
  capped: boolean;
  /** Before the year is over, the card says "so far". */
  soFar: boolean;
  /** Stars per month, January first. */
  months: number[];
  /** The month with the most stars (0 is January), the earliest on a tie; null with no stars. */
  busiest: number | null;
  /** The top three languages, most stars first, then by name. */
  languages: WrappedLanguage[];
  /** The most-starred repo starred within EARLY_DAYS of being made. */
  earlyFind: EarlyFind | null;
  /** How many of the year's stars were pushed in the last ALIVE_DAYS and aren't archived. */
  alive: number;
  /** Absent on a year read before these were counted. */
  oldestDig?: OldestDig | null;
  smallFind?: SmallFind | null;
  starType?: StarType | null;
};

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Whether a page of stars, newest first, reached back past the start of the year. */
export const reachedBefore = (edges: StarEdge[], year: number) => edges.some((edge) => Date.parse(edge.starredAt) < Date.UTC(year, 0, 1));

/**
 * The year's numbers from a person's starred repos.
 *
 * Args:
 *   edges: Starred repos in any order; those starred outside the year are ignored.
 *   now: The time now (epoch ms), for "so far" and for whether a repo is still alive.
 *   capped: True when there were more stars in the year than were read.
 *   year: The year to sum up.
 *   login: Whose stars these are, for stars on their own repos; "" counts none.
 */
export function wrappedStats(edges: StarEdge[], now: number, capped = false, year = WRAPPED_YEAR, login = ""): WrappedStats {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  const inYear = edges.filter((edge) => {
    const at = Date.parse(edge.starredAt);
    return at >= start && at < end;
  });

  const months = Array.from({ length: 12 }, () => 0);
  for (const edge of inYear) months[new Date(edge.starredAt).getUTCMonth()] += 1;
  const most = Math.max(...months);
  const busiest = most > 0 ? months.indexOf(most) : null;

  const byLanguage = new Map<string, WrappedLanguage>();
  for (const { node } of inYear) {
    if (!node.primaryLanguage) continue;
    const seen = byLanguage.get(node.primaryLanguage.name) ?? { name: node.primaryLanguage.name, color: node.primaryLanguage.color, count: 0 };
    seen.count += 1;
    byLanguage.set(seen.name, seen);
  }
  const languages = [...byLanguage.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 3);

  let earlyFind: EarlyFind | null = null;
  for (const { starredAt, node } of inYear) {
    const daysOld = Math.floor((Date.parse(starredAt) - Date.parse(node.createdAt)) / DAY_MS);
    if (!(daysOld >= 0 && daysOld <= EARLY_DAYS)) continue;
    const better = !earlyFind || node.stargazerCount > earlyFind.stars || (node.stargazerCount === earlyFind.stars && node.nameWithOwner < earlyFind.fullName);
    if (better) earlyFind = { fullName: node.nameWithOwner, stars: node.stargazerCount, daysOld };
  }

  const alive = inYear.filter(({ node }) => !node.isArchived && node.pushedAt !== null && now - Date.parse(node.pushedAt) <= ALIVE_DAYS * DAY_MS).length;

  let oldestDig: OldestDig | null = null;
  let oldestAt = Infinity;
  let smallFind: SmallFind | null = null;
  for (const { node } of inYear) {
    const made = Date.parse(node.createdAt);
    if (made < oldestAt) {
      oldestAt = made;
      oldestDig = { fullName: node.nameWithOwner, stars: node.stargazerCount, made: new Date(made).getUTCFullYear() };
    }
    if (node.stargazerCount > SMALL_FLOOR && (!smallFind || node.stargazerCount < smallFind.stars)) smallFind = { fullName: node.nameWithOwner, stars: node.stargazerCount };
  }

  return { year, count: inYear.length, capped, soFar: now < end, months, busiest, languages, earlyFind, alive, oldestDig, smallFind, starType: starTypeOf(inYear, byLanguage, alive, now, login) };
}

const percent = (part: number, whole: number) => `${Math.round((part / whole) * 100)}%`;

/** The class a year's stars lean toward most (see TYPICAL), or null with too few stars to say. */
function starTypeOf(inYear: StarEdge[], byLanguage: Map<string, WrappedLanguage>, alive: number, now: number, login: string): StarType | null {
  const n = inYear.length;
  if (n < TYPE_MIN) return null;
  const count = (test: (node: StarEdge["node"]) => boolean) => inYear.filter(({ node }) => test(node)).length;
  const small = count((node) => node.stargazerCount < 1000);
  const old = count((node) => now - Date.parse(node.createdAt) >= 8 * 365.25 * DAY_MS);
  const own = login ? count((node) => node.nameWithOwner.split("/")[0].toLowerCase() === login.toLowerCase()) : 0;
  const top = [...byLanguage.values()].sort((x, y) => y.count - x.count)[0];
  const kinds = byLanguage.size;
  const quiet = n - alive;
  const measures: Record<StarTypeId, [measure: number, fact: string, line: string]> = {
    scout: [small / n, `${percent(small, n)} under 1,000 stars`, `${percent(small, n)} of your stars went to repos under 1,000 stars. You get there first.`],
    veteran: [old / n, `${percent(old, n)} are 8+ years old`, `${percent(old, n)} of your stars went to repos 8+ years old. Classics never miss.`],
    specialist: [top ? top.count / n : 0, top ? `${percent(top.count, n)} ${top.name}` : "", top ? `${percent(top.count, n)} ${top.name}. You know what you like.` : ""],
    collector: [kinds / Math.sqrt(n), `${kinds} languages`, `${n} stars in ${kinds} languages. Commitment is a ${WRAPPED_YEAR + 1} problem.`],
    archivist: [quiet / n, `${percent(quiet, n)} gone quiet`, `${percent(quiet, n)} of your stars went to repos gone quiet. Somebody has to remember them.`],
    maintainer: [own / n, `${own} of your own repos`, `${own} stars on your own repos. Self-belief is a feature.`],
  };
  let best: StarType | null = null;
  let bestScore = -Infinity;
  for (const klass of STAR_TYPES) {
    const [typical, strong] = TYPICAL[klass];
    const score = (measures[klass][0] - typical) / (strong - typical);
    if (score > bestScore) {
      bestScore = score;
      best = { klass, fact: measures[klass][1], line: measures[klass][2] };
    }
  }
  return best;
}

/** "1,000+" for a capped count, else the count with a thousands comma. */
export const countText = (stats: Pick<WrappedStats, "count" | "capped">) => `${stats.count.toLocaleString("en-US")}${stats.capped ? "+" : ""}`;

/** The share of the year's stars still alive, as a whole percent; null with no stars. */
export const alivePercent = (stats: Pick<WrappedStats, "count" | "alive">) => (stats.count > 0 ? Math.round((stats.alive / stats.count) * 100) : null);

/** One line for a post: "412 repos, mostly Rust, peak in March." */
export function summaryLine(stats: WrappedStats): string {
  if (stats.count === 0) return `No public stars in ${stats.year}${stats.soFar ? " yet" : ""}.`;
  const parts = [`${countText(stats)} ${stats.count === 1 ? "repo" : "repos"}`];
  if (stats.languages[0]) parts.push(`mostly ${stats.languages[0].name}`);
  if (stats.busiest !== null && stats.count > 1) parts.push(`peak in ${MONTHS[stats.busiest]}`);
  return `${parts.join(", ")}.`;
}
