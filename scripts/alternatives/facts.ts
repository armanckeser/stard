/** One repo as GitHub described it when facts.json was written (refresh.ts). */
export type Facts = {
  name: string;
  description: string | null;
  stars: number;
  archived: boolean;
  pushedAt: string | null;
  license: string | null;
  spdx: string | null;
  health: number;
  signals: Record<string, number>;
  /** GitHub's main language and its color, for the language dot. */
  language?: { name: string; color: string | null } | null;
  /** Commits on the default branch in each of the 12 full months before the read, oldest first. */
  commits?: number[];
};
