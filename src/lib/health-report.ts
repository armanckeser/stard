import type { Repo } from "./collections";
import { HEALTH_BANDS, healthBand } from "./health-band";

const AREAS = [
  { key: "commit_recency", label: "Commits" },
  { key: "issue_resolution", label: "Issues" },
  { key: "contributors", label: "Contributors" },
  { key: "star_velocity", label: "Star growth" },
  { key: "release_cadence", label: "Releases" },
] as const;

export type HealthReport = {
  scored: number;
  average: number;
  /** How many repos score in each band, best first. */
  bands: { id: (typeof HEALTH_BANDS)[number]["id"]; count: number }[];
  /** The average of each part of the score, best first. */
  areas: { label: string; value: number }[];
};

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Null while no repo has a score, as on the public demo. */
export function healthReport(repos: Pick<Repo, "health_score" | "health_data">[]): HealthReport | null {
  const scores = repos.flatMap((repo) => repo.health_score ?? []);
  if (scores.length === 0) return null;
  const detailed = repos.flatMap((repo) => (repo.health_data ? [repo.health_data] : []));
  return {
    scored: scores.length,
    average: mean(scores),
    bands: HEALTH_BANDS.map(({ id }) => ({ id, count: scores.filter((score) => healthBand(score).id === id).length })),
    areas: detailed.length === 0 ? [] : AREAS.map(({ key, label }) => ({ label, value: mean(detailed.map((data) => Number(data[key]) || 0)) })).sort((a, b) => b.value - a.value),
  };
}
