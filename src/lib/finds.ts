import type { Find } from "../../server/finds";
import { CARD_ORIGIN } from "./published-list";

export type Finds = { login: string; year: number; finds: Find[]; unread: number };

const REFUSALS: Record<number, (login: string) => string> = {
  403: () => "This account asked Stard not to read its stars.",
  404: (login) => `No GitHub user called ${login}.`,
  503: () => "GitHub is busy. Try again in a few minutes.",
};

/** The young repos someone starred this year and how each grew since, read by the Worker once a day. */
export async function readFinds(login: string): Promise<Finds> {
  const response = await fetch(`${CARD_ORIGIN}/api/wrapped/finds?user=${encodeURIComponent(login)}`);
  if (response.ok) return (await response.json()) as Finds;
  throw new Error(REFUSALS[response.status]?.(login) ?? "GitHub didn't answer. Try again in a minute.");
}

/** The address someone shares; `ref` counts the visits it brings (lib/events.ts). */
export const findsLink = (login: string) => `${CARD_ORIGIN}/finds?user=${encodeURIComponent(login)}&ref=finds`;
