// Freshness buckets by days since the last push. The Your taste page and the table's
// Last push filter share these, so a count there matches the rows it opens.
export const FRESHNESS_BUCKETS = [
  { id: "active", label: "Active (<6mo)", period: "Past 6 months", maxDays: 180 },
  { id: "aging", label: "Aging (6–12mo)", period: "6 to 12 months ago", maxDays: 365 },
  { id: "stale", label: "Stale (1–2yr)", period: "1 to 2 years ago", maxDays: 730 },
  { id: "dormant", label: "Dormant (>2yr)", period: "Over 2 years ago", maxDays: Infinity },
] as const;

export type FreshnessId = (typeof FRESHNESS_BUCKETS)[number]["id"];

const DAY_MS = 86_400_000;

// A repo with no push date counts as dormant.
export function freshnessOf(pushedAt: string | null, now = Date.now()): FreshnessId {
  const days = pushedAt ? (now - new Date(pushedAt).getTime()) / DAY_MS : Infinity;
  return FRESHNESS_BUCKETS.find((b) => days < b.maxDays)?.id ?? "dormant";
}

const QUIET_AFTER_MS = 182 * DAY_MS;

/** Archived, or no push in six months: what a README and an agent's search leave out. */
export function isQuiet(repo: { is_archived: boolean; pushed_at: string | null }, now: number): boolean {
  return repo.is_archived || !repo.pushed_at || now - Date.parse(repo.pushed_at) >= QUIET_AFTER_MS;
}

// Search params that open the stars table on the repos a count covers. Your taste counts
// archived repos too, so the link includes them over the table's active-only default.
export function starsLink(filter: Record<string, string>): Record<string, string> {
  return { ...filter, archived: "+true,+false" };
}
