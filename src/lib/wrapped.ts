import { summaryLine } from "../../server/wrapped";
import type { SlideId, WrappedYear } from "../../server/wrapped-slides";
import { CARD_ORIGIN } from "./published-list";
import { throwOverLimit } from "./worker-reply";

export type { SlideId, WrappedYear };

const REFUSALS: Record<number, (login: string) => string> = {
  400: () => "That isn't a GitHub username.",
  403: () => "This account asked Stard not to read its stars.",
  404: (login) => `No GitHub user called ${login}.`,
  503: () => "GitHub is busy. Try again in a few minutes.",
};
export const NO_ANSWER = "GitHub didn't answer. Try again in a minute.";

/** One part of someone's year of stars, read by the Worker once a day. Throws what to tell the visitor. */
export async function readPart<T>(part: "stats" | "finds", login: string): Promise<T> {
  const response = await fetch(`${CARD_ORIGIN}/api/wrapped/${part}?user=${encodeURIComponent(login)}`);
  if (response.ok) return (await response.json()) as T;
  throwOverLimit(response);
  throw new Error(REFUSALS[response.status]?.(login) ?? NO_ANSWER);
}

export const readYear = (login: string) => readPart<WrappedYear>("stats", login);

export const slideUrl = (slide: SlideId | "poster", login: string) => `${CARD_ORIGIN}/api/card/wrapped/${slide}.png?user=${encodeURIComponent(login)}`;

/** The address someone shares, on the public site whichever build it is shared from. */
export const wrappedLink = (login: string) => `${CARD_ORIGIN}/wrapped/${login}`;

export const postText = ({ login, stats }: WrappedYear, mine: boolean) => `${mine ? "My" : `${login}'s`} ${stats.year} in GitHub stars: ${summaryLine(stats)} Yours:`;

export const readmeSnippet = ({ login, stats }: WrappedYear) => `[![${stats.year} in stars](${slideUrl("poster", login)})](${wrappedLink(login)})`;
