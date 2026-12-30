import { useSyncExternalStore } from "react";
import { DEMO, demoSnapshotUser } from "./demo";
import { LOGIN, validLogin } from "./published-list";

// Who is visiting, and whose stars the demo is showing them. Kept apart from the loading
// (show-user.ts), so Play and Battle can ask for a name without the stars tables.

const SAVED = "stard.hub.login";

/** The last username typed here as the visitor's own. */
export function savedLogin(): string | undefined {
  try {
    const kept = localStorage.getItem(SAVED);
    return kept && validLogin(kept) ? kept : undefined;
  } catch {
    return undefined;
  }
}

/** Only for a name someone typed: a shared link or an example is someone else's. */
export function saveLogin(login: string) {
  try {
    localStorage.setItem(SAVED, login);
  } catch {
    // Not kept past this visit; the address still carries the name.
  }
}

/**
 * A script for the page's head: keeps a name typed as the visitor's own when the form is sent before the
 * app has started. The browser then opens ?user=, which can't tell it from a link about someone else.
 */
export const KEEP_EARLY_NAME = `document.addEventListener("submit",function(e){try{
var f=e.target;if(!f.hasAttribute("data-own-name"))return;
var n=f.elements.user.value.trim().replace(/^@/,"");if(${LOGIN}.test(n))localStorage.setItem(${JSON.stringify(SAVED)},n)}catch(x){}},true);`;

export const sameLogin = (a: string | null | undefined, b: string | null | undefined) => (a ?? "").toLowerCase() === (b ?? "").toLowerCase();

// The snapshot's owner until someone's stars are loaded (show-user.ts).
let shown: string | null = demoSnapshotUser;
const listeners = new Set<() => void>();

export const shownUser = () => shown;

export function setShownUser(login: string) {
  shown = login;
  for (const listener of listeners) listener();
}

/** Whose stars the demo is showing now; null in the other builds, which hold their owner's. */
export function useShownUser(): string | null {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, shownUser, shownUser);
}

/**
 * The name a page opens with: the one in its address, then the visitor's own, then whoever a
 * link loaded earlier in this visit. Never the snapshot's owner. A self-hosted build knows its
 * own account, so there only the address counts.
 */
export function visitorLogin(fromAddress?: string | null): string | undefined {
  if (fromAddress || !DEMO) return fromAddress ?? undefined;
  return savedLogin() ?? (shown && !sameLogin(shown, demoSnapshotUser) ? shown : undefined);
}
