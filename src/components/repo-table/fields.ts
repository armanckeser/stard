import type { Repo, StarList } from "@/lib/collections";
import { FRESHNESS_BUCKETS, freshnessOf } from "@/lib/freshness";
import { HEALTH_BANDS, healthBand } from "@/lib/health-band";

/** How a number's slider moves: whole steps from 0 to `steps`, each standing for a value. */
export interface Scale {
  min: number;
  max: number;
  steps: number;
  bins: number;
  /** The smallest difference someone can type. */
  precision: number;
  toValue: (step: number) => number;
  toStep: (value: number) => number;
}

export interface Grouping {
  of: (repo: Repo) => string[];
  /** Groups in this order, the same way round as the column's "highest" or "newest" first. Without one, the biggest group leads. */
  order?: readonly { id: string; label: string; note?: string; color?: string }[];
  /** The heading over repos that belong to no group. */
  rest: string;
  restFirst?: boolean;
}

interface FieldBase {
  id: string;
  label: string;
  /** Its name in the page's address, as a filter and as a group. */
  param: string;
  group?: Grouping;
}

export interface TextField extends FieldBase {
  kind: "text";
  value: (repo: Repo) => string | null;
}
export interface NumberField extends FieldBase {
  kind: "number";
  value: (repo: Repo) => number | null;
  scale: (repos: Repo[]) => Scale;
}
export interface SetField extends FieldBase {
  kind: "set";
  value: (repo: Repo) => string | null;
  values: (repo: Repo) => string[];
  /** What a filter can pick, where that is more than `values`. */
  pickable?: (repo: Repo) => string[];
  nameOf: (value: string) => string;
}
export interface DateField extends FieldBase {
  kind: "date";
  value: (repo: Repo) => string | null;
}
export type Field = TextField | NumberField | SetField | DateField;

export type ListContext = {
  lists: StarList[];
  /** repo id -> ids of the Lists that repo is in; a repo missing from the map is in none */
  listIdsByRepo: Map<string, string[]>;
};

export const HEALTH = "health_score";

export function topicsOf(repo: Repo): string[] {
  return repo.topics?.split(",").map((topic) => topic.trim()).filter(Boolean) ?? [];
}

const healthScale = (): Scale => ({
  min: 0, max: 10, steps: 100, bins: 20, precision: 0.1, toValue: (step) => step / 10, toStep: (value) => Math.round(value * 10),
});

const ratingScale = (): Scale => ({
  min: 1, max: 5, steps: 4, bins: 5, precision: 1, toValue: (step) => step + 1, toStep: (value) => value - 1,
});

const STEPS_PER_TENFOLD = 10;

// Stars run from 0 to hundreds of thousands, so equal steps multiply instead of add.
function countScale(read: (repo: Repo) => number) {
  return (repos: Repo[]): Scale => {
    const max = repos.reduce((top, repo) => Math.max(top, read(repo)), 1);
    // Whole numbers only, each once: two steps on the same count would trap the arrow keys between them.
    const stops = [0];
    for (let step = 0; stops[stops.length - 1] < max; step++) {
      const stop = Math.min(max, Math.round(Number((10 ** (step / STEPS_PER_TENFOLD)).toPrecision(2))));
      if (stop > stops[stops.length - 1]) stops.push(stop);
    }
    const steps = stops.length - 1;
    return {
      min: 0, max, steps, bins: 20, precision: 1,
      toStep: (value) => {
        const above = stops.findIndex((stop) => stop > value);
        return above < 0 ? steps : above - 1 + (value - stops[above - 1]) / (stops[above] - stops[above - 1]);
      },
      toValue: (step) => {
        const below = Math.min(steps - 1, Math.floor(step));
        return Math.round(stops[below] + (stops[below + 1] - stops[below]) * (step - below));
      },
    };
  };
}

const PUSH_PERIODS = FRESHNESS_BUCKETS.map(({ id, period }) => ({ id, label: period }));

const NO_LIST = "none";

const own = (value: string) => value;

export function repoFields(listContext?: ListContext): Field[] {
  const listName = new Map(listContext?.lists.map((list) => [list.id, list.name]));
  const listsOf = (repo: Repo) => listContext?.listIdsByRepo.get(repo.id)?.filter((id) => listName.has(id)) ?? [];
  // Repos in no List count as being in this one, so that pile can be picked beside real Lists.
  const listsOrNone = (repo: Repo) => { const ids = listsOf(repo); return ids.length ? ids : [NO_LIST]; };
  const nameOfList = (id: string) => (id === NO_LIST ? "Not in any list" : listName.get(id) ?? "A deleted list");

  return [
    { id: "full_name", label: "Repository", kind: "text", param: "full_name", value: (repo) => repo.full_name },
    {
      id: HEALTH, label: "Health", kind: "number", param: "health", value: (repo) => repo.health_score, scale: healthScale,
      group: { of: (repo) => (repo.health_score === null ? [] : [healthBand(repo.health_score).id]), order: HEALTH_BANDS, rest: "Not scored yet" },
    },
    { id: "stars", label: "Stars", kind: "number", param: "stars", value: (repo) => repo.stars, scale: countScale((repo) => repo.stars) },
    {
      id: "language", label: "Language", kind: "set", param: "language", value: (repo) => repo.language,
      values: (repo) => (repo.language ? [repo.language] : []), nameOf: own,
      group: { of: (repo) => (repo.language ? [repo.language] : []), rest: "No language" },
    },
    {
      id: "pushed_at", label: "Last push", kind: "date", param: "freshness", value: (repo) => repo.pushed_at,
      group: { of: (repo) => (repo.pushed_at ? [freshnessOf(repo.pushed_at)] : []), order: PUSH_PERIODS, rest: "Never pushed" },
    },
    { id: "starred_at", label: "Starred", kind: "date", param: "starred", value: (repo) => repo.starred_at },
    ...(listContext
      ? [{
          id: "lists", label: "List", kind: "set", param: "lists",
          value: (repo) => { const [first] = listsOf(repo); return first ? nameOfList(first) : null; },
          values: listsOf, pickable: listsOrNone, nameOf: nameOfList,
          // GitHub's own stars page can't show the repos in no List; people open this view to sort that pile.
          group: { of: listsOf, rest: "Not in any list", restFirst: true },
        } satisfies SetField]
      : []),
    {
      id: "topics", label: "Topics", kind: "set", param: "topics", value: (repo) => topicsOf(repo)[0] ?? null,
      values: topicsOf, nameOf: own,
      group: { of: (repo) => topicsOf(repo).slice(0, 1), rest: "No topics" },
    },
    { id: "forks", label: "Forks", kind: "number", param: "forks", value: (repo) => repo.forks, scale: countScale((repo) => repo.forks) },
    { id: "usefulness_rating", label: "Rating", kind: "number", param: "rating", value: (repo) => repo.usefulness_rating || null, scale: ratingScale },
  ];
}
