import { useSyncExternalStore } from "react";
import { apiRefreshHealth } from "./api";
import type { HealthSummary } from "./local-sync";
import { APP_MODE } from "./mode";

// Scoring takes minutes for a big account and outlives the page that started it, so whether it runs is kept here.
let running = 0;
const listeners = new Set<() => void>();

function setRunning(change: 1 | -1) {
  running += change;
  for (const listener of listeners) listener();
}

/** The demo has no GitHub token, and a score can't be read without one. */
export const CAN_SCORE_HEALTH = APP_MODE !== "demo";

export async function scoreHealth(which: "missing" | "all", onProgress: (summary: HealthSummary) => void = () => {}): Promise<HealthSummary> {
  setRunning(1);
  try {
    return APP_MODE === "local" ? await (await import("./local-sync")).scoreHealthLocally(which, onProgress) : await apiRefreshHealth(which, onProgress);
  } finally {
    setRunning(-1);
  }
}

export function useScoringHealth(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => running > 0,
    () => false,
  );
}
