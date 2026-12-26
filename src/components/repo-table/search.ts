// The address keys the stars table reads. Every page loads this to check its address, so it
// stays apart from the table (fields.ts) and does without zod.

const RANGES = ["health", "health_score", "stars", "forks", "rating", "usefulness_rating", "freshness", "starred"] as const;
const KEYS = ["sort", "group", "search", "archived", "language", "topics", "lists", "tags", "freshness", "starred"] as const;

type Key = (typeof KEYS)[number] | `${(typeof RANGES)[number]}${"Min" | "Max"}`;
// Older links named a field by its id: health_score-low, health_scoreMin, usefulness_ratingMax.
const TABLE_KEYS: string[] = [...KEYS, ...RANGES.flatMap((name) => [`${name}Min`, `${name}Max`])];

type TableSearch = { [K in Key]?: string | number };

export function tableSearch(search: Record<string, unknown>): TableSearch {
  return Object.fromEntries(TABLE_KEYS.flatMap((key) => (typeof search[key] === "string" || typeof search[key] === "number" ? [[key, search[key]]] : [])));
}

/** The stars page's address: the table's keys, and whose stars to show, read once by DemoUserForm when the page opens. */
export function starsSearch(search: Record<string, unknown>): TableSearch & { user?: string } {
  return { ...tableSearch(search), ...(typeof search.user === "string" ? { user: search.user } : {}) };
}
