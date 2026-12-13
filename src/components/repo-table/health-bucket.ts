import type { Repo } from "@/lib/collections";

// The Health column colours a score red under 4, muted from 4 to 6.9 and normal at
// 7 and up. These buckets follow the badge colours, so filtering on "Dying" picks
// exactly the red badges. A repo with no score yet is its own bucket: the score is
// computed after the import, so "not scored" is a real state, not a broken one.
export type HealthBucket = "unscored" | "dying" | "ok" | "healthy";

export const HEALTH_BUCKET_OPTIONS: { value: HealthBucket; label: string }[] = [
  { value: "healthy", label: "Healthy (7+)" },
  { value: "ok", label: "OK (4 to 6.9)" },
  { value: "dying", label: "Dying (under 4)" },
  { value: "unscored", label: "Not scored yet" },
];

export function healthBucket(score: number | null | undefined): HealthBucket {
  if (score == null) return "unscored";
  if (score < 4) return "dying";
  if (score < 7) return "ok";
  return "healthy";
}

export function repoHealthBucket(repo: Pick<Repo, "health_score">): HealthBucket {
  return healthBucket(repo.health_score);
}

// Unscored repos sort last in both directions: an unknown score is not a bad one,
// so "worst first" must not fill the top of the table with blanks.
export function compareHealth(
  a: number | null | undefined,
  b: number | null | undefined,
  direction: "best" | "worst",
): number {
  const left = a ?? null;
  const right = b ?? null;
  if (left === null && right === null) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return direction === "best" ? right - left : left - right;
}
