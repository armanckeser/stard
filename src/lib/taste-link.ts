import { CARD_ORIGIN } from "./published-list";
import type { View } from "./taste";

/** The address someone shares: that person's stars, coloured as they were when shared. `ref` counts the visits it brings (lib/events.ts). */
export function tasteLink(login: string, view: View): string {
  return `${CARD_ORIGIN}/explore?user=${encodeURIComponent(login)}${view === "language" ? "" : `&by=${view}`}&ref=taste`;
}
