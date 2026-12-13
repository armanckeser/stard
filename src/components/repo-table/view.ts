import { z } from "zod";
import type { Repo } from "@/lib/collections";
import { FRESHNESS_BUCKETS, freshnessOf } from "@/lib/freshness";
import type { Field } from "./fields";

// What the stars table shows: which repos, in what order, in which groups, and how that is written in the page's address.

export type Direction = "asc" | "desc";
export type Operator = "is" | "not" | "empty" | "filled";
export type RangeFilter = { min?: number; max?: number };
/** For a date, a value is a preset's id, or "on:", "before:" or "after:" and a day. */
export type PickFilter = { op: Operator; values: string[] };
export type Filter = RangeFilter | PickFilter;

export interface ViewState {
  sort: { field: string; direction: Direction };
  /** A field, or null for one flat list. Left out until someone chooses: the table then groups by health if it can. */
  group?: string | null;
  filters: Record<string, Filter>;
  archived: "hide" | "show" | "only";
  search: string;
  page: number;
}

export interface RepoGroup {
  id: string;
  label: string;
  note?: string;
  color?: string;
  repos: Repo[];
}

const DEFAULT_SORT: ViewState["sort"] = { field: "stars", direction: "desc" };

export const DATE_PRESETS = [
  { id: "week", label: "Past week" },
  { id: "month", label: "Past month" },
  ...FRESHNESS_BUCKETS.map(({ id, period }) => ({ id, label: period })),
];
const PRESET_DAYS: Record<string, number> = { week: 7, month: 30 };
const DAY_MS = 86_400_000;

const text = z.string().optional();
const amount = z.coerce.number().optional();
export const tableSearchSchema = z.object({
  sort: text, group: text, search: text, page: amount, archived: text,
  language: text, topics: text, lists: text, freshness: text, starred: text,
  healthMin: amount, healthMax: amount, starsMin: amount, starsMax: amount,
  forksMin: amount, forksMax: amount, ratingMin: amount, ratingMax: amount,
});

export const firstDirection = (field: Field): Direction => (field.kind === "number" || field.kind === "date" ? "desc" : "asc");

const SORT_WORDS = {
  number: { desc: "Highest first", asc: "Lowest first" },
  date: { desc: "Newest first", asc: "Oldest first" },
  text: { asc: "A to Z", desc: "Z to A" },
  set: { asc: "A to Z", desc: "Z to A" },
};
export const sortWords = (field: Field, direction: Direction) => SORT_WORDS[field.kind][direction];

export const isPick = (filter: Filter): filter is PickFilter => "op" in filter;

export function isActive(filter: Filter): boolean {
  if (!isPick(filter)) return filter.min !== undefined || filter.max !== undefined;
  return filter.op === "empty" || filter.op === "filled" || filter.values.length > 0;
}

/* ---------- the page's address ---------- */

const SORT_SUFFIX = { number: { desc: "high", asc: "low" }, date: { desc: "newest", asc: "oldest" }, text: { asc: "asc", desc: "desc" }, set: { asc: "asc", desc: "desc" } };
const EMPTY_TOKEN = "is-empty";
const FILLED_TOKEN = "not-empty";

type Params = Record<string, unknown>;

function parsePick(raw: string): PickFilter | null {
  if (raw === EMPTY_TOKEN) return { op: "empty", values: [] };
  if (raw === FILLED_TOKEN) return { op: "filled", values: [] };
  const tokens = raw.split(",").filter((token) => token && token !== "*");
  const excluded = tokens.filter((token) => token.startsWith("-"));
  const included = tokens.filter((token) => !token.startsWith("-"));
  if (included.length) return { op: "is", values: included.map((token) => token.replace(/^\+/, "")) };
  if (excluded.length) return { op: "not", values: excluded.map((token) => token.slice(1)) };
  return null;
}

function serializePick({ op, values }: PickFilter): string {
  if (op === "empty") return EMPTY_TOKEN;
  if (op === "filled") return FILLED_TOKEN;
  return values.map((value) => `${op === "not" ? "-" : "+"}${value}`).join(",");
}

function parseAmount(...candidates: unknown[]): number | undefined {
  const raw = candidates.find((candidate) => candidate !== undefined && candidate !== "");
  const amount = Number(raw);
  return raw === undefined || Number.isNaN(amount) ? undefined : amount;
}

function parseSort(raw: unknown, fields: Field[]): ViewState["sort"] {
  for (const field of fields) {
    for (const direction of ["asc", "desc"] as const) {
      if (raw === `${field.id}-${SORT_SUFFIX[field.kind][direction]}`) return { field: field.id, direction };
    }
  }
  return DEFAULT_SORT;
}

const NO_GROUP = "none";
const ARCHIVED = { show: "+true,+false", only: "+true" };

function parseArchived(raw: unknown): ViewState["archived"] {
  if (raw === undefined || raw === "+false" || raw === "-true") return "hide";
  return raw === "+true" || raw === "-false" ? "only" : "show";
}

export function parseView(params: Params, fields: Field[]): ViewState {
  const filters: Record<string, Filter> = {};
  for (const field of fields) {
    if (field.kind === "number") {
      // Older links named a range after the database column, like health_scoreMin.
      const min = parseAmount(params[`${field.param}Min`], params[`${field.id}Min`]);
      const max = parseAmount(params[`${field.param}Max`], params[`${field.id}Max`]);
      if (min !== undefined || max !== undefined) filters[field.id] = { min, max };
    } else if (field.kind !== "text" && params[field.param] !== undefined) {
      const pick = parsePick(String(params[field.param]));
      if (pick) filters[field.id] = pick;
    }
  }
  return {
    sort: parseSort(params.sort, fields),
    group: params.group === NO_GROUP ? null : fields.find((field) => field.group && field.param === params.group)?.id,
    filters,
    archived: parseArchived(params.archived),
    search: params.search === undefined ? "" : String(params.search),
    page: parseAmount(params.page) ?? 0,
  };
}

export function serializeView(state: ViewState, fields: Field[]): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  for (const field of fields) {
    if (state.sort.field === field.id && (state.sort.field !== DEFAULT_SORT.field || state.sort.direction !== DEFAULT_SORT.direction)) {
      params.sort = `${field.id}-${SORT_SUFFIX[field.kind][state.sort.direction]}`;
    }
    if (state.group === field.id) params.group = field.param;
    const filter = state.filters[field.id];
    if (!filter || !isActive(filter)) continue;
    if (isPick(filter)) {
      params[field.param] = serializePick(filter);
    } else {
      if (filter.min !== undefined) params[`${field.param}Min`] = filter.min;
      if (filter.max !== undefined) params[`${field.param}Max`] = filter.max;
    }
  }
  if (state.group === null) params.group = NO_GROUP;
  if (state.archived !== "hide") params.archived = ARCHIVED[state.archived];
  if (state.search) params.search = state.search;
  if (state.page > 0) params.page = state.page;
  return params;
}

/* ---------- which repos ---------- */

/** The day a moment falls on where the reader is, as 2026-12-13. */
export function dayOf(moment: string | number): string {
  const date = new Date(moment);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function matchesDate(moment: string | null, values: string[], now: number): boolean {
  const exact = values.filter((value) => value.includes(":"));
  if (exact.length === 0) {
    return values.some((preset) => {
      const days = PRESET_DAYS[preset];
      if (days === undefined) return freshnessOf(moment, now) === preset;
      return moment !== null && (now - new Date(moment).getTime()) / DAY_MS < days;
    });
  }
  if (moment === null) return false;
  const day = dayOf(moment);
  return exact.every((value) => {
    const [side, limit] = value.split(":");
    if (side === "before") return day < limit;
    return side === "after" ? day > limit : day === limit;
  });
}

function matchesFilter(repo: Repo, field: Field, filter: Filter, now: number): boolean {
  if (!isPick(filter)) {
    const value = field.value(repo) as number | null;
    return value !== null && value >= (filter.min ?? -Infinity) && value <= (filter.max ?? Infinity);
  }
  if (field.kind === "date") return matchesDate(field.value(repo), filter.values, now) === (filter.op === "is");
  if (field.kind !== "set") return true;
  const values = field.values(repo);
  if (filter.op === "empty") return values.length === 0;
  if (filter.op === "filled") return values.length > 0;
  return (field.pickable?.(repo) ?? values).some((value) => filter.values.includes(value)) === (filter.op === "is");
}

function matchesSearch(repo: Repo, search: string): boolean {
  return [repo.full_name, repo.description, repo.language, repo.topics, repo.notes].some((part) => part?.toLowerCase().includes(search));
}

/** The repos that pass every filter, except the one on `skip`: what that column's own panel counts. */
export function filterRepos(repos: Repo[], fields: Field[], state: ViewState, skip?: string): Repo[] {
  const now = Date.now();
  const search = state.search.toLowerCase().trim();
  const active = fields.filter((field) => field.id !== skip && state.filters[field.id] && isActive(state.filters[field.id]));
  return repos.filter((repo) =>
    (state.archived === "show" || repo.is_archived === (state.archived === "only"))
    && (!search || matchesSearch(repo, search))
    && active.every((field) => matchesFilter(repo, field, state.filters[field.id], now)));
}

/** A repo with nothing to sort by goes last both ways, and ties go to the one with more stars. */
export function sortRepos(repos: Repo[], fields: Field[], { field: id, direction }: ViewState["sort"]): Repo[] {
  const field = fields.find((candidate) => candidate.id === id)!;
  const sign = direction === "desc" ? -1 : 1;
  return [...repos].sort((a, b) => {
    const x = field.value(a);
    const y = field.value(b);
    if (x === null || y === null) return Number(x === null) - Number(y === null) || b.stars - a.stars;
    const order = typeof x === "number" ? x - (y as number) : x.localeCompare(String(y));
    return order * sign || b.stars - a.stars;
  });
}

export function groupRepos(repos: Repo[], field: Field, sort: ViewState["sort"]): RepoGroup[] {
  const grouping = field.group!;
  const members = new Map<string, Repo[]>();
  const rest: Repo[] = [];
  for (const repo of repos) {
    const ids = grouping.of(repo);
    if (ids.length === 0) rest.push(repo);
    for (const id of ids) {
      const group = members.get(id);
      if (group) group.push(repo);
      else members.set(id, [repo]);
    }
  }
  let groups: RepoGroup[];
  if (grouping.order) {
    groups = grouping.order.flatMap(({ id, label, note, color }) => (members.has(id) ? [{ id, label, note, color, repos: members.get(id)! }] : []));
    if (sort.field === field.id && sort.direction === "asc") groups.reverse();
  } else {
    groups = [...members]
      .map(([id, grouped]) => ({ id, label: field.kind === "set" ? field.nameOf(id) : id, repos: grouped }))
      .sort((a, b) => b.repos.length - a.repos.length);
  }
  if (rest.length) groups[grouping.restFirst ? "unshift" : "push"]({ id: "", label: grouping.rest, repos: rest });
  return groups;
}

/* ---------- in words ---------- */

const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
export const formatNumber = (value: number) => numberFormat.format(value);

export const formatDay = (day: string) =>
  new Date(`${day}T00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

const EXACT_ORDER = ["on", "after", "before"];

export function describeFilter(field: Field, filter: Filter): string {
  if (!isPick(filter)) {
    const { min, max } = filter;
    if (min === undefined) return `up to ${formatNumber(max!)}`;
    return max === undefined ? `${formatNumber(min)} and up` : `${formatNumber(min)} to ${formatNumber(max)}`;
  }
  if (filter.op === "empty") return "is empty";
  if (filter.op === "filled") return "is not empty";
  const not = filter.op === "not" ? "not " : "";
  if (field.kind === "date") {
    const exact = EXACT_ORDER.flatMap((side) => filter.values.filter((value) => value.startsWith(`${side}:`)));
    const words = exact.length
      ? exact.map((value) => `${value.split(":")[0]} ${formatDay(value.split(":")[1])}`).join(" and ")
      : filter.values.map((value) => DATE_PRESETS.find((preset) => preset.id === value)?.label.toLowerCase() ?? value).join(" or ");
    return not + words;
  }
  const names = filter.values.map((value) => (field.kind === "set" ? field.nameOf(value) : value));
  return not + (names.length > 2 ? `${names.length} picked` : names.join(" or "));
}
