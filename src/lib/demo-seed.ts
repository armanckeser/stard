import { DEMO } from "./demo";

// The snapshot itself: about 100 KB, so only what shows its stars loads it (collections.ts).

type DemoSnapshot = {
  generated_at: string;
  repos: Record<string, unknown>[];
  lists: Record<string, unknown>[];
  list_items: Record<string, unknown>[];
};

// A glob rather than a plain import so a normal build, which never runs the
// snapshot script, still compiles when the file does not exist.
const snapshotModules = import.meta.glob<DemoSnapshot>("./demo/demo-data.json", { eager: true, import: "default" });
const snapshot: DemoSnapshot | undefined = DEMO ? Object.values(snapshotModules)[0] : undefined;

/** The moment a drawn stars table tells its ages from: the browser has to repeat them (drawn.ts). */
export const DRAWN_AT = snapshot ? Date.parse(snapshot.generated_at) : 0;

export function demoSeed(): Record<string, readonly Record<string, unknown>[]> {
  return { repos: snapshot?.repos ?? [], lists: snapshot?.lists ?? [], list_items: snapshot?.list_items ?? [] };
}
