import type { RepoPagesData } from "../../scripts/repo-pages-data.ts";

// The repos built ahead of time, read by scripts/repo-pages-data.ts before the build. Without
// that file the site builds no repo pages, and the Worker draws them all.
const found = import.meta.glob<RepoPagesData>("./data/repos.json", { eager: true, import: "default" });
export const REPOS: RepoPagesData = Object.values(found)[0] ?? { builtAt: Date.now(), top: [], repos: [] };
