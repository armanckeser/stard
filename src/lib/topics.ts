import type { TasteRepo } from "./taste";
import { countBy, yearOf } from "./taste";

// What each year of someone's stars was about: the topics that set it apart from their other years.

export function topicsOf(repo: { topics: string | null }): string[] {
  return repo.topics?.split(",").map((topic) => topic.trim()).filter(Boolean) ?? [];
}

export type YearTopic = {
  name: string;
  /** Every spelling the year's repos use ("ai-agent", "ai-agents"), which is what finds them in the stars table. */
  spellings: string[];
};
export type TasteYear = { year: number; stars: number; language: string | null; topics: YearTopic[] };

/** Topics that say how a repo is built, or that it is a repo, but not what it is about. */
const GENERIC = new Set([
  "agent", "ai", "app", "application", "artificialintelligence", "awesome", "awesomelist", "cli", "code", "coding", "collection", "commandline", "development", "foss", "free", "framework", "github",
  "hacktoberfest", "javascriptlibrary", "library", "list", "opensource", "programming", "programminglanguage", "project", "python3", "resource", "software", "tool", "typescriptlibrary", "webapp", "website",
]);
const SAME = new Map([["selfhosting", "selfhosted"], ["selfhost", "selfhosted"], ["llmagent", "aiagent"], ["devtool", "developertool"]]);
const LANGUAGE_NAMES = new Set(["c", "c++", "cpp", "csharp", "dart", "elixir", "go", "golang", "java", "javascript", "kotlin", "lua", "php", "python", "ruby", "rust", "shell", "swift", "typescript", "vue", "zig"]);

const TOPICS_A_YEAR = 4;
const STARS_A_YEAR = 10;
const MIN_REPOS = 2;
const MIN_SHARE = 0.04;

/** One key for every spelling: no hyphens, no plural. */
function keyOf(topic: string): string {
  const joined = topic.toLowerCase().replace(/[-_ ]/g, "");
  const single = joined.length > 3 && joined.endsWith("s") && !/(ss|js|os)$/.test(joined) ? joined.slice(0, -1) : joined;
  return SAME.get(single) ?? single;
}

const wordsOf = (topic: string) => new Set(topic.toLowerCase().split("-").map((word) => (word.length > 3 ? word.replace(/s$/, "") : word)));

/** "claude" says nothing new beside "claude-code". */
function repeats(topic: string, other: string): boolean {
  const [a, b] = [wordsOf(topic), wordsOf(other)];
  return [...a].every((word) => b.has(word)) || [...b].every((word) => a.has(word));
}

/** The years with something to say, latest first. */
export function yearTopics(repos: TasteRepo[]): TasteYear[] {
  const spelled = countBy(repos, topicsOf);
  const spellings = new Map<string, string[]>();
  for (const topic of [...spelled.keys()].sort((a, b) => spelled.get(b)! - spelled.get(a)! || a.localeCompare(b))) spellings.set(keyOf(topic), [...(spellings.get(keyOf(topic)) ?? []), topic]);
  const languages = new Set([...LANGUAGE_NAMES, ...repos.flatMap((repo) => (repo.language ? [repo.language.toLowerCase()] : []))]);
  const keysOf = (repo: TasteRepo) => [...new Set(topicsOf(repo).filter((topic) => !languages.has(topic.toLowerCase())).map(keyOf))].filter((key) => !GENERIC.has(key));

  const ever = countBy(repos, keysOf);
  const years = [...new Set(repos.flatMap((repo) => yearOf(repo) ?? []))].sort((a, b) => b - a).flatMap((year) => {
    const starred = repos.filter((repo) => yearOf(repo) === year);
    if (starred.length < STARS_A_YEAR) return [];
    const counts = countBy(starred, keysOf);
    const share = (key: string) => counts.get(key)! / starred.length;
    // One is added on both sides of the other years, so a topic they never had is rare, not infinitely so.
    const elsewhere = (key: string) => (ever.get(key)! - counts.get(key)! + 1) / (repos.length - starred.length + 1);
    const common = [...counts.keys()].filter((key) => counts.get(key)! >= Math.max(MIN_REPOS, starred.length * MIN_SHARE));
    return [{ year, starred, weight: new Map(common.map((key) => [key, share(key) * Math.log(1 + share(key) / elsewhere(key))])) }];
  });
  // A topic is said once, in the year it stood out most.
  const belongs = (key: string, weight: number) => years.every((other) => (other.weight.get(key) ?? 0) <= weight);

  return years.flatMap(({ year, starred, weight }) => {
    const picked: YearTopic[] = [];
    for (const [key] of [...weight].filter(([key, own]) => belongs(key, own)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
      const [name] = spellings.get(key)!;
      if (picked.some((topic) => repeats(topic.name, name))) continue;
      picked.push({ name, spellings: spellings.get(key)! });
      if (picked.length === TOPICS_A_YEAR) break;
    }
    if (picked.length === 0) return [];
    const language = [...countBy(starred, (repo) => (repo.language ? [repo.language] : []))].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
    return [{ year, stars: starred.length, language, topics: picked }];
  });
}
