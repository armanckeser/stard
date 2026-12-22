import { EVENT_PATH, type BrowserEvent, type EventBody } from "../../server/events";
import { CARD_ORIGIN } from "./published-list";

// The Play screen's counters (server/events.ts), sent to the Worker as beacons. Only the
// public demo counts: a self-hosted build never sends anything anywhere.

/** The site that sent the visitor here, as a host name; "" when there is none or it can't be read. */
function referringHost(): string {
  try {
    return document.referrer ? new URL(document.referrer).hostname : "";
  } catch {
    return "";
  }
}

// A post links with ?ref=<name> (ig-2026-12-16-1), so the Monday report can rank posts by visits.
const REF = /^[a-z0-9-]{1,40}$/;

/** Counts a visit that came with ?ref=, once per page load. The name is all that is sent. */
export function countRefVisit(search = window.location.search): void {
  if (import.meta.env.VITE_DEMO !== "1") return;
  const ref = new URLSearchParams(search).get("ref")?.toLowerCase();
  if (!ref || !REF.test(ref)) return;
  const body: EventBody = { event: "ref_visit", from: ref };
  navigator.sendBeacon?.(`${CARD_ORIGIN}${EVENT_PATH}`, JSON.stringify(body));
}

/**
 * Counts one step of a run. `from` is sent with `run_started` only, the step a visit begins
 * with; `won` with `run_finished`, since a run that ends in round 5 may be won or lost.
 */
export function countEvent(event: BrowserEvent, round?: number, won?: boolean): void {
  if (import.meta.env.VITE_DEMO !== "1") return;
  const body: EventBody = { event, round, won: won === undefined ? undefined : won ? 1 : 0, from: event === "run_started" ? referringHost() : undefined };
  // A string goes as text/plain, which needs no preflight; a lost beacon is a lost count, never an error.
  navigator.sendBeacon?.(`${CARD_ORIGIN}${EVENT_PATH}`, JSON.stringify(body));
}
