// Star stories: two or three plain sentences about someone's year of stars, under the
// Wrapped deck. Each kind of story measures one thing, shows only with enough evidence,
// and is scored by how far the measure sits above a typical account's (see BASELINE), so
// the stories shown are the ones most unusual for this person. Pure: the year's stars,
// the history positions (server/wrapped-deck.ts) and the user's own repos in, sentences out.

import { AHEAD_MIN, CALL_MIN, inYear, notOwn, type Position } from "./wrapped-deck.ts";
import { MONTHS, TYPICAL, WRAPPED_YEAR, type StarEdge, type WrappedStats } from "./wrapped.ts";

const DAY_MS = 86_400_000;
/** A story shows with a score above 0, at most this many. */
const STORIES_SHOWN = 3;
/** A late star is on a repo at least this big. */
const GIANT = 20_000;
/** Stars the user gave in the days before making a repo of their own. */
const LEAD_DAYS = 60;

export type StoryId = "contrast" | "after" | "shift" | "busiest" | "quiet" | "lead" | "streak" | "owner" | "oldest";
export type Story = { id: StoryId; text: string; score: number };
type Candidate = { id: StoryId; text: string; measure: number; repos: string[] };

/** A repo of the user's own, as `repositories(ownerAffiliations: OWNER)` answers. */
export type OwnRepo = { nameWithOwner: string; createdAt: string; description: string | null };

export type StoryInput = { edges: StarEdge[]; login: string; positions: Position[]; own: OwnRepo[]; stats: WrappedStats; now: number; year?: number };

/**
 * Where each measure sits for a typical account (the median) and a strong one (the top
 * tenth), among the accounts that had the story at all: 42 real accounts with 20+ stars in
 * 2026, sampled on 2026-12-05 with 16 history reads each. contrast is log10 of the late
 * place over the early one; after is log10 of the people who starred after; shift is the
 * change in share between the halves of the year (5 accounts had one); busiest is the
 * busiest month over an average month; quiet is the star type's archivist measure.
 */
const BASELINE: Record<StoryId, [typical: number, strong: number]> = {
  contrast: [1.7, 3],
  after: [4.3, 5],
  shift: [0.25, 0.35],
  busiest: [3.4, 11.7],
  quiet: TYPICAL.archivist,
  lead: [5, 17],
  streak: [6, 34],
  owner: [7, 44],
  oldest: [14, 16],
};

const fmt = (n: number) => n.toLocaleString("en-US");
const share = (part: number, whole: number) => `${Math.round((part / whole) * 100)}%`;
const day = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
const ahead = (p: Position) => 1 - p.then / p.now;

// Words too common in repo names and descriptions to say what a group of repos is about.
const STOP = new Set(
  "about after also based best build built code core easy fast from full have into just like make more most open project simple source that their them then this tool tools using with your yours other over under than what when will free used uses".split(" "),
);
/** The distinct words of a repo's name and description, four letters or more. */
const wordsOf = (name: string, description: string | null | undefined) =>
  new Set(`${name.split("/")[1] ?? name} ${description ?? ""}`.toLowerCase().split(/[^a-z0-9+#]+/).filter((w) => w.length >= 4 && !STOP.has(w) && !/^\d+$/.test(w)));
const AI = /\b(ai|llms?|agents?|agentic|gpt|claude|codex|copilot|mcp|rag|openai|anthropic|gemini|ollama|inference|prompts?)\b/i;
const mentionsAi = (e: StarEdge) => AI.test(`${e.node.nameWithOwner.replace(/[-_/]/g, " ")} ${e.node.description ?? ""}`);

/** The word most of `edges` mention, and how many do; the earliest word in the alphabet on a tie. */
function topWord(edges: StarEdge[], among?: Set<string>): [string, number] | null {
  const counts = new Map<string, number>();
  for (const e of edges) for (const w of wordsOf(e.node.nameWithOwner, e.node.description)) if (!among || among.has(w)) counts.set(w, (counts.get(w) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] ?? null;
}

export function storyCandidates({ edges, login, positions, own, stats, now, year = WRAPPED_YEAR }: StoryInput): Candidate[] {
  const stars = inYear(edges, year);
  const picks = notOwn(stars, login);
  const out: Candidate[] = [];
  const name = (p: Position) => p.edge.node.nameWithOwner;

  const early = positions.filter((p) => !p.launch && p.now >= CALL_MIN && ahead(p) >= AHEAD_MIN).sort((a, b) => ahead(b) - ahead(a))[0];
  const late = positions.filter((p) => p.now >= GIANT).sort((a, b) => b.before - a.before)[0];
  if (early && late && early !== late && late.before >= 10 * early.then)
    out.push({ id: "contrast", measure: Math.log10(late.before / early.then), repos: [name(early), name(late)], text: `You starred ${name(early)} at ${fmt(early.then)} stars and ${name(late)} after ${fmt(late.before)} other people.` });

  const after = positions.filter((p) => !p.launch && ahead(p) >= AHEAD_MIN).sort((a, b) => b.now - b.then - (a.now - a.then))[0];
  if (after && after.now - after.then >= 1000)
    out.push({ id: "after", measure: Math.log10(after.now - after.then), repos: [name(after)], text: `${fmt(after.now - after.then)} people starred ${name(after)} after you.` });

  const half = Date.UTC(year, 6, 1);
  const [first, second] = [stars.filter((e) => Date.parse(e.starredAt) < half), stars.filter((e) => Date.parse(e.starredAt) >= half)];
  if (first.length >= 15 && second.length >= 15) {
    const groups: [string, (e: StarEdge) => boolean][] = [["Repos that mention AI or agents", mentionsAi]];
    for (const language of new Set(stars.map((e) => e.node.primaryLanguage?.name).filter((l): l is string => !!l))) groups.push([language, (e) => e.node.primaryLanguage?.name === language]);
    let best: Candidate | null = null;
    for (const [label, test] of groups) {
      const [a, b] = [first.filter(test).length, second.filter(test).length];
      const change = Math.abs(b / second.length - a / first.length);
      if (change >= 0.2 && Math.max(a, b) >= 8 && (!best || change > best.measure))
        best = { id: "shift", measure: change, repos: [], text: `${label} went from ${share(a, first.length)} of your stars in January to June to ${share(b, second.length)} in July to December.` };
    }
    if (best) out.push(best);
  }

  if (stats.busiest !== null) {
    const month = stats.busiest;
    const inMonth = stars.filter((e) => new Date(e.starredAt).getUTCMonth() === month);
    const months = stats.soFar ? new Date(now).getUTCMonth() + 1 : 12;
    const word = topWord(inMonth);
    if (inMonth.length >= 8 && word && word[1] >= 4 && word[1] >= 0.3 * inMonth.length)
      out.push({ id: "busiest", measure: inMonth.length / (stars.length / months), repos: [], text: `${MONTHS[month]} was your busiest month with ${inMonth.length} stars, and ${word[1]} of them mention “${word[0]}”.` });
  }

  const quiet = stats.count - stats.alive;
  if (stats.count >= 20 && !stats.capped && stats.starType?.klass !== "archivist")
    out.push({ id: "quiet", measure: quiet / stats.count, repos: [], text: `${quiet} of your ${stats.count} stars this year went to repos now archived or without a push in 90 days.` });

  let lead: Candidate | null = null;
  for (const repo of own) {
    const made = Date.parse(repo.createdAt);
    if (new Date(made).getUTCFullYear() !== year) continue;
    const window = picks.filter((e) => Date.parse(e.starredAt) < made && Date.parse(e.starredAt) >= made - LEAD_DAYS * DAY_MS);
    const word = topWord(window, wordsOf(repo.nameWithOwner, repo.description));
    if (word && word[1] >= 3 && (!lead || word[1] > lead.measure))
      lead = { id: "lead", measure: word[1], repos: [repo.nameWithOwner], text: `In the ${LEAD_DAYS} days before you made ${repo.nameWithOwner}, you starred ${word[1]} repos that mention “${word[0]}”.` };
  }
  if (lead) out.push(lead);

  const days = [...new Set(stars.map((e) => Math.floor(Date.parse(e.starredAt) / DAY_MS)))].sort((a, b) => a - b);
  let run: [number, number] = [0, 0];
  for (let i = 0, start = 0; i < days.length; i++) {
    if (i > 0 && days[i] !== days[i - 1] + 1) start = i;
    if (i - start > run[1] - run[0]) run = [start, i];
  }
  const length = days.length ? run[1] - run[0] + 1 : 0;
  if (length >= 5) out.push({ id: "streak", measure: length, repos: [], text: `You starred something ${length} days in a row, from ${day(days[run[0]] * DAY_MS)} to ${day(days[run[1]] * DAY_MS)}.` });

  const byOwner = new Map<string, number>();
  for (const e of picks) {
    const owner = e.node.nameWithOwner.split("/")[0];
    byOwner.set(owner, (byOwner.get(owner) ?? 0) + 1);
  }
  const [owner, count] = [...byOwner].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] ?? ["", 0];
  if (count >= 4) out.push({ id: "owner", measure: count, repos: [], text: `You starred ${count} repos from ${owner} this year.` });

  const dig = stats.oldestDig;
  if (dig && year - dig.made >= 8) out.push({ id: "oldest", measure: year - dig.made, repos: [dig.fullName], text: `Your oldest pick of the year, ${dig.fullName}, dates from ${dig.made}.` });
  return out;
}

/** The stories most unusual for this person, best first; none that only matches a typical account, and no repo told twice. */
export function starStories(input: StoryInput): Story[] {
  const scored = storyCandidates(input)
    .map((c) => {
      const [typical, strong] = BASELINE[c.id];
      return { ...c, score: (c.measure - typical) / (strong - typical) };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score);
  const told = new Set<string>();
  const out: Story[] = [];
  for (const c of scored) {
    if (out.length === STORIES_SHOWN) break;
    if (c.repos.some((r) => told.has(r))) continue;
    c.repos.forEach((r) => told.add(r));
    out.push({ id: c.id, text: c.text, score: Math.round(c.score * 100) / 100 });
  }
  return out;
}

/**
 * A story told about someone, by name, to a reader who isn't them: "106 people starred a/b after troy."
 * Every story is in the past tense, so no verb changes. "you" counts only as a whole word between
 * spaces, since a repo can be called you-dont-need/You-Dont-Need-JavaScript.
 */
export const storyAbout = (text: string, login: string): string =>
  text.replace(/(^|\s)you(r?)(?=[\s.,]|$)/gi, (_, before: string, own: string) => `${before}${login}${own && "'s"}`);
