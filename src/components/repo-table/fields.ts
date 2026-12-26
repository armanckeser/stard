import { countScale, DEFAULT_DATE_PRESETS, defineView, type Scale } from "@armanckeser/dataview";
import type { Repo, StarList } from "@/lib/collections";
import { FRESHNESS_BUCKETS, freshnessOf } from "@/lib/freshness";
import type { TagContext } from "@/lib/tags";
import { HEALTH_BANDS, healthBand } from "@/lib/health-band";

// What the stars table can sort, filter and group by, on @armanckeser/dataview.

export type ListContext = {
  lists: StarList[];
  /** repo id -> ids of the Lists that repo is in; a repo missing from the map is in none */
  listIdsByRepo: Map<string, string[]>;
};

export const HEALTH = "health_score";
export const NOUN = { one: "repo", many: "repos" };

export function topicsOf(repo: Repo): string[] {
  return repo.topics?.split(",").map((topic) => topic.trim()).filter(Boolean) ?? [];
}

const healthScale = (): Scale => ({
  min: 0, max: 10, steps: 100, bins: 20, precision: 0.1, toValue: (step) => step / 10, toStep: (value) => Math.round(value * 10),
});

const ratingScale = (): Scale => ({
  min: 1, max: 5, steps: 4, bins: 5, precision: 1, toValue: (step) => step + 1, toStep: (value) => value - 1,
});

const PUSH_PERIODS = FRESHNESS_BUCKETS.map(({ id, period }) => ({ value: id, label: period }));

// Explore's chart and this filter share the buckets, so a bar's count matches the rows its link opens.
const DATE_PRESETS = [
  ...DEFAULT_DATE_PRESETS.filter((preset) => preset.id !== "year"),
  ...FRESHNESS_BUCKETS.map(({ id, period }) => ({
    id, label: period, test: (moment: number | null, now: number) => freshnessOf(moment === null ? null : new Date(moment).toISOString(), now) === id,
  })),
];

export const HIDDEN_AT_FIRST = ["starred_at", "lists", "topics", "forks", "usefulness_rating"];

/** `scored` is false while no repo has a health score and none is on the way: grouping by health would make one pile. */
export function repoView(listContext?: ListContext, { scored = true, tags }: { scored?: boolean; tags?: TagContext } = {}) {
  const listName = new Map(listContext?.lists.map((list) => [list.id, list.name]));
  const listsOf = (repo: Repo) => listContext?.listIdsByRepo.get(repo.id)?.filter((id) => listName.has(id)) ?? [];

  const tagName = new Map(tags?.tags.map((tag) => [tag.id, tag.name]));
  const tagsOf = (repo: Repo) => (tags?.tagIdsByRepo.get(repo.id) ?? [])
    .filter((id) => tagName.has(id))
    .sort((a, b) => tagName.get(a)!.localeCompare(tagName.get(b)!));

  return defineView<Repo>({
    fields: (f) => [
      f.text({ id: "full_name", label: "Repository", get: (repo) => repo.full_name }),
      f.number({
        id: HEALTH, label: "Health", param: "health", get: (repo) => repo.health_score, scale: healthScale,
        group: scored
          ? { key: (repo) => (repo.health_score === null ? null : healthBand(repo.health_score).id), order: HEALTH_BANDS.map(({ id, label, note, color }) => ({ value: id, label, note, color })), rest: "Not scored yet" }
          : undefined,
      }),
      f.number({ id: "stars", label: "Stars", get: (repo) => repo.stars, scale: (repos) => countScale(repos.map((repo) => repo.stars)) }),
      f.option({ id: "language", label: "Language", get: (repo) => repo.language, group: { rest: "No language" } }),
      f.date({
        id: "pushed_at", label: "Last push", param: "freshness", get: (repo) => repo.pushed_at, presets: DATE_PRESETS,
        group: { key: (repo) => (repo.pushed_at ? freshnessOf(repo.pushed_at) : null), order: PUSH_PERIODS, rest: "Never pushed" },
      }),
      f.date({ id: "starred_at", label: "Starred", param: "starred", get: (repo) => repo.starred_at, presets: DATE_PRESETS }),
      ...(listContext
        ? [f.option({
            id: "lists", label: "List", get: listsOf, nameOf: (id) => listName.get(id) ?? "A deleted list",
            // GitHub's own stars page can't show the repos in no List; people open this view to sort that pile.
            none: { label: "Not in any list" }, group: { restFirst: true },
          })]
        : []),
      // Until a repo has a tag, the column would be empty and its filter would have nothing to pick.
      ...(tagName.size > 0
        ? [f.option({ id: "tags", label: "Tags", get: tagsOf, nameOf: (id) => tagName.get(id) ?? "A deleted tag", none: { label: "No tags" }, group: { rest: "No tags" } })]
        : []),
      f.option({ id: "topics", label: "Topics", get: topicsOf, group: { key: (repo) => topicsOf(repo)[0] ?? null, rest: "No topics" } }),
      f.number({ id: "forks", label: "Forks", get: (repo) => repo.forks, scale: (repos) => countScale(repos.map((repo) => repo.forks)) }),
      f.number({ id: "usefulness_rating", label: "Rating", param: "rating", get: (repo) => repo.usefulness_rating || null, scale: ratingScale }),
    ],
    defaults: { sort: { field: "stars", dir: "desc" } },
    search: (repo) => [repo.description, repo.language, repo.topics, repo.notes, ...tagsOf(repo).map((id) => tagName.get(id)!)],
    tieBreak: (a, b) => b.stars - a.stars,
  });
}

/* ---------- archived repos, which the table leaves out until asked ---------- */

export type Archived = "hide" | "show" | "only";
const ARCHIVED_PARAM = { show: "+true,+false", only: "+true" };

export function archivedOf(raw: unknown): Archived {
  if (raw === undefined || raw === "+false" || raw === "-true") return "hide";
  return raw === "+true" || raw === "-false" ? "only" : "show";
}

export const archivedParam = (archived: Archived): Record<string, string> => (archived === "hide" ? {} : { archived: ARCHIVED_PARAM[archived] });

export const withArchived = (repos: Repo[], archived: Archived) =>
  archived === "show" ? repos : repos.filter((repo) => repo.is_archived === (archived === "only"));

/* ---------- the page's address (its keys are in search.ts) ---------- */

/** The router quotes a string that reads as a number, so a range's ends go back as numbers. */
export const toSearch = (params: Record<string, string>): Record<string, string | number> =>
  Object.fromEntries(Object.entries(params).map(([key, raw]) => [key, /(Min|Max)$/.test(key) && raw !== "" && !Number.isNaN(Number(raw)) ? Number(raw) : raw]));
