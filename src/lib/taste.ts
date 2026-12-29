import type { Repo } from "./collections";
import { FRESHNESS_BUCKETS, freshnessOf, starsLink } from "./freshness";

// "Your taste" (routes/explore.tsx): how the stars are grouped into colours, and the sentence each
// grouping says about them. Pure, so every claim on the page can be tested against a small set of stars.

const DAY_MS = 86_400_000;
const NUMBER = new Intl.NumberFormat("en-US");

export type TasteRepo = Pick<Repo, "id" | "full_name" | "language" | "stars" | "topics" | "starred_at" | "is_archived" | "pushed_at">;

/* ---------- who the page speaks to ---------- */

export type Voice = { who: string; whose: string };
export const YOU: Voice = { who: "you", whose: "your" };
/** For a post, which its reader sees under the poster's own name. */
export const ME: Voice = { who: "I", whose: "my" };
export const named = (login: string): Voice => ({ who: login, whose: `${login}'s` });

export const capital = ({ whose }: Voice) => (whose === "your" || whose === "my" ? whose[0].toUpperCase() + whose.slice(1) : whose);

/** A sentence whose coloured words name a group of dots. */
export type Phrase = (string | { text: string; group: string })[];
export const plain = (phrase: Phrase) => phrase.map((part) => (typeof part === "string" ? part : part.text)).join("");

/* ---------- how alive a repo is ---------- */

export type LifeState = "week" | "recent" | "quiet" | "dead";

export const daysQuiet = (pushedAt: string | null, now: number) => (pushedAt ? Math.max(0, (now - Date.parse(pushedAt)) / DAY_MS) : Infinity);

/** The edges are the stars table's own ("Past week", "Past 6 months"), so a count matches the rows its link opens. */
export function lifeOf(repo: Pick<Repo, "is_archived" | "pushed_at">, now: number): LifeState {
  if (repo.is_archived) return "dead";
  if (daysQuiet(repo.pushed_at, now) < 7) return "week";
  return freshnessOf(repo.pushed_at, now) === "active" ? "recent" : "quiet";
}

const plural = (count: number, word: string) => (count === 1 ? `a ${word}` : `${count} ${word}s`);

/** How long, as someone would say it: "3 months", "2 years". */
export function lengthOf(days: number): string {
  if (days >= 730) return plural(Math.floor(days / 365), "year");
  if (days >= 30) return plural(Math.floor(days / 30), "month");
  return plural(Math.max(1, Math.floor(days)), "day");
}

export function lifeWords(repo: Pick<Repo, "is_archived" | "pushed_at">, now: number): string {
  if (repo.is_archived) return "dead";
  const days = daysQuiet(repo.pushed_at, now);
  if (days < 7) return "updated this week";
  if (days < 31) return "updated in the last month";
  return days === Infinity ? "never updated" : `no update in ${lengthOf(days)}`;
}

/* ---------- groups: what colour means ---------- */

export type StarsSearch = Record<string, string>;
export type GroupLink = { label: string; count: number; search: StarsSearch };
export type Group = { id: string; label: string; count: number; color: string; hollow?: true; links: GroupLink[] };
export type View = "language" | "alive" | "lists";
export type Grouping = {
  view: View;
  groups: Group[];
  /** The groups a repo is in. The first gives the dot its colour. */
  of: (repo: TasteRepo) => string[];
};

/** Five hues that stay apart for colour-blind readers on this background, every pair checked; a sixth would not, so the rest is grey. */
const HUES = ["#4b8bff", "#00c781", "#ef6a35", "#a5e8f5", "#ffd84d"];
/** The languages most people star keep their hue on everyone's page; any other takes one that is free. */
const LANGUAGE_HUE: Record<string, string> = { Python: HUES[0], TypeScript: HUES[1], Rust: HUES[2], Go: HUES[3], JavaScript: HUES[4] };
const REST_COLOR = "#5b6467";
export const LIFE_COLOR: Record<LifeState, string> = { week: "#00c781", recent: "#1f8a63", quiet: "#ffb84d", dead: "#ff6b5e" };

const REST = "rest";
const DEAD = "dead";
const LINKS_IN_REST = 8;

const deadLink = (count: number): GroupLink => ({ label: "dead", count, search: { archived: "+true" } });

function deadGroup(repos: TasteRepo[]): Group[] {
  const count = repos.filter((repo) => repo.is_archived).length;
  return count === 0 ? [] : [{ id: DEAD, label: "Dead", count, color: "#a3abab", hollow: true, links: [deadLink(count)] }];
}

type Kind = { id: string; label: string; count: number; search: StarsSearch };

/** The biggest kinds get a colour each and the others share the grey. */
function coloured(kinds: Kind[], outside: { count: number; label: string; links: GroupLink[] }, hues: Record<string, string> = {}): { groups: Group[]; colourOf: (id: string) => string } {
  const link = ({ label, count, search }: Kind): GroupLink => ({ label, count, search });
  const shown = kinds.slice(0, HUES.length);
  const others = kinds.slice(HUES.length);
  const free = HUES.filter((hue) => !shown.some((kind) => hues[kind.id] === hue));
  const groups: Group[] = shown.map((kind) => ({ id: kind.id, label: kind.label, count: kind.count, color: hues[kind.id] ?? free.shift()!, links: [link(kind)] }));
  if (outside.count > 0) groups.push({ id: REST, label: outside.label, count: outside.count, color: REST_COLOR, links: [...outside.links, ...others.slice(0, LINKS_IN_REST).map(link)] });
  const ids = new Set(shown.map((kind) => kind.id));
  return { groups, colourOf: (id) => (ids.has(id) ? id : REST) };
}

/** Biggest first; the name settles a tie, so a colour never moves between two visits. */
const byCount = (a: { count: number; label: string }, b: { count: number; label: string }) => b.count - a.count || a.label.localeCompare(b.label);

export function countBy<T>(items: T[], keysOf: (item: T) => string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) for (const key of keysOf(item)) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}

const languagesOf = (repo: TasteRepo) => (repo.language ? [repo.language] : []);

export function byLanguage(repos: TasteRepo[]): Grouping {
  const kinds = [...countBy(repos, languagesOf)].map(([id, count]) => ({ id, label: id, count, search: starsLink({ language: `+${id}` }) })).sort(byCount);
  const top = kinds.slice(0, HUES.length).reduce((sum, kind) => sum + kind.count, 0);
  const { groups, colourOf } = coloured(kinds, { count: repos.length - top, label: "Everything else", links: [] }, LANGUAGE_HUE);
  return { view: "language", groups: [...groups, ...deadGroup(repos)], of: (repo) => [colourOf(repo.language ?? ""), ...(repo.is_archived ? [DEAD] : [])] };
}

const LIFE_LABEL: Record<LifeState, string> = { week: "Updated this week", recent: "In the last six months", quiet: "Quiet for longer", dead: "Dead" };

export function byLife(repos: TasteRepo[], now: number): Grouping {
  const counts = countBy(repos, (repo) => [lifeOf(repo, now)]);
  const count = (state: LifeState) => counts.get(state) ?? 0;
  const quietIn = (id: string) => repos.filter((repo) => !repo.is_archived && freshnessOf(repo.pushed_at, now) === id).length;
  const links: Record<LifeState, GroupLink[]> = {
    week: [{ label: "updated this week", count: count("week"), search: { freshness: "+week" } }],
    recent: [{ label: "updated in the last six months, this week included", count: count("week") + count("recent"), search: { freshness: "+active" } }],
    quiet: FRESHNESS_BUCKETS.filter(({ id }) => id !== "active").map(({ id, period }) => ({ label: period.toLowerCase(), count: quietIn(id), search: { freshness: `+${id}` } })).filter((link) => link.count > 0),
    dead: [deadLink(count("dead"))],
  };
  const states: LifeState[] = ["week", "recent", "quiet", "dead"];
  return {
    view: "alive",
    groups: states.filter((state) => count(state) > 0).map((state) => ({ id: state, label: LIFE_LABEL[state], count: count(state), color: LIFE_COLOR[state], ...(state === "dead" ? { hollow: true as const } : {}), links: links[state] })),
    of: (repo) => [lifeOf(repo, now)],
  };
}

export type TasteList = { id: string; name: string };

/** Nothing when no star is in a List: there would be one grey pile to look at. */
export function byList(repos: TasteRepo[], lists: TasteList[], items: { list_id: string; repo_id: string }[]): Grouping | null {
  const known = new Set(lists.map((list) => list.id));
  const starred = new Set(repos.map((repo) => repo.id));
  const listsOf = new Map<string, string[]>();
  for (const { list_id, repo_id } of items) {
    if (known.has(list_id) && starred.has(repo_id)) listsOf.set(repo_id, [...(listsOf.get(repo_id) ?? []), list_id]);
  }
  if (listsOf.size === 0) return null;
  const sizes = countBy([...listsOf.values()], (ids) => ids);
  const kinds = lists.filter(({ id }) => sizes.has(id)).map(({ id, name }) => ({ id, label: name, count: sizes.get(id)!, search: starsLink({ lists: `+${id}` }) })).sort(byCount);
  const rank = new Map(kinds.map((kind, i) => [kind.id, i]));
  const top = new Set(kinds.slice(0, HUES.length).map((kind) => kind.id));
  const loose = repos.length - listsOf.size;
  const outside = repos.filter((repo) => !(listsOf.get(repo.id) ?? []).some((id) => top.has(id))).length;
  const { groups, colourOf } = coloured(kinds, {
    count: outside,
    label: kinds.length > HUES.length ? "Other Lists, or none" : "In no List",
    links: loose > 0 ? [{ label: "in no List", count: loose, search: starsLink({ lists: "+none" }) }] : [],
  });
  return {
    view: "lists",
    groups: [...groups, ...deadGroup(repos)],
    of: (repo) => {
      const mine = [...(listsOf.get(repo.id) ?? [])].sort((a, b) => rank.get(a)! - rank.get(b)!).map(colourOf);
      return [...new Set([mine[0] ?? REST, ...mine.filter((id) => id !== REST)]), ...(repo.is_archived ? [DEAD] : [])];
    },
  };
}

/* ---------- headlines ---------- */

/** `more` when these are only the latest stars: a year cut short can't be compared with a whole one. */
export type Reading = { voice: Voice; now: number; more: boolean };

const FEW = 30;
const YEAR_MIN = 15;

const starsOf = (count: number, more: boolean) => `${NUMBER.format(count)} ${more ? "latest " : ""}${count === 1 ? "star" : "stars"}`;
export const yearOf = (repo: Pick<Repo, "starred_at">) => (repo.starred_at ? Number(repo.starred_at.slice(0, 4)) : null);

/** The language with the most of these repos, when no other has as many. */
function leader(counts: Map<string, number>): string | null {
  const [first, second] = [...counts].sort((a, b) => b[1] - a[1]);
  return first && first[1] > (second?.[1] ?? 0) ? first[0] : null;
}

const total = (counts: Map<string, number>) => [...counts.values()].reduce((sum, count) => sum + count, 0);

/** What changed between the latest year with enough stars and the one before it; null when there is no such pair. */
function yearChange(repos: TasteRepo[], { voice, now, more }: Reading): Phrase | null {
  const inYear = (year: number) => countBy(repos.filter((repo) => yearOf(repo) === year), languagesOf);
  const thisYear = new Date(now).getUTCFullYear();
  const year = [thisYear, thisYear - 1].find((candidate) => total(inYear(candidate)) >= YEAR_MIN);
  if (year === undefined) return null;
  const oldest = Math.min(...repos.map((repo) => yearOf(repo) ?? Infinity));
  const [before, after] = [inYear(year - 1), inYear(year)];
  if (total(before) < YEAR_MIN || (more && oldest >= year - 1)) return null;
  const [old, current] = [leader(before), leader(after)];
  if (!old || !current) return null;
  const word = (language: string) => ({ text: language, group: language });
  if (old === current) return [word(old), ` stayed ${voice.whose} top language in ${year}`];

  const lead = (counts: Map<string, number>, a: string, b: string) => ((counts.get(a) ?? 0) - (counts.get(b) ?? 0)) / total(counts);
  // A handful of repos either way is chance, not a change of mind.
  if (lead(before, old, current) < 0.03 || lead(after, current, old) < 0.1) return null;
  const share = (counts: Map<string, number>) => (counts.get(old) ?? 0) / total(counts);
  if (share(after) <= share(before) * 0.75) return [`In ${year} ${voice.who} left `, word(old), " for ", word(current)];
  return [`In ${year} `, word(current), " overtook ", word(old), ` in ${voice.whose} stars`];
}

export function languageStory(repos: TasteRepo[], reading: Reading): Phrase {
  const { voice, more } = reading;
  const counts = countBy(repos, languagesOf);
  const stars = starsOf(repos.length, more);
  if (counts.size === 0) return [`GitHub names no language for ${voice.whose} ${stars}`];
  const top = leader(counts);
  if (repos.length < FEW) {
    const first = `${capital(voice)} first ${stars}`;
    if (top && counts.get(top)! > repos.length / 2) return [counts.get(top) === repos.length ? `${first}, all ` : `${first}, mostly `, { text: top, group: top }];
    return [`${first}, in ${plural(counts.size, "language")}`];
  }
  const change = yearChange(repos, reading);
  if (change) return change;
  return top ? [{ text: top, group: top }, ` leads ${voice.whose} ${stars}`] : [`${capital(voice)} ${stars} span ${counts.size} languages`];
}

export function lifeStory(repos: TasteRepo[], { voice, now, more }: Reading): Phrase {
  const counts = countBy(repos, (repo) => [lifeOf(repo, now)]);
  const [week, recent, quiet, dead] = (["week", "recent", "quiet", "dead"] as const).map((state) => counts.get(state) ?? 0);
  const of = ` of ${voice.whose} ${starsOf(repos.length, more)} `;
  const say = (count: number, group: LifeState, words: string): Phrase => [{ text: NUMBER.format(count), group }, of, words];
  if (week >= repos.length / 4) return say(week, "week", "shipped this week");
  if (week + recent >= repos.length / 2) return say(week + recent, week > 0 ? "week" : "recent", "shipped in the last six months");
  return dead > quiet ? say(dead, "dead", dead === 1 ? "is dead" : "are dead") : say(quiet, "quiet", quiet === 1 ? "went quiet" : "have gone quiet");
}

export function listStory(repos: TasteRepo[], grouping: Grouping, { voice, more }: Reading): Phrase {
  const [biggest] = grouping.groups;
  const loose = grouping.groups.find((group) => group.id === REST)?.links.find((link) => link.search.lists === "+none")?.count ?? 0;
  if (loose > repos.length / 2) return [`${NUMBER.format(loose)} of ${voice.whose} ${starsOf(repos.length, more)} are in no List`];
  return [{ text: biggest.label, group: biggest.id }, ` is ${voice.whose} biggest List, with ${biggest.count === 1 ? "1 repo" : `${NUMBER.format(biggest.count)} repos`}`];
}
