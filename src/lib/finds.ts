import type { Find } from "../../server/finds";
import { CARD_ORIGIN } from "./published-list";
import { readPart } from "./wrapped";

export type Finds = { login: string; year: number; finds: Find[]; unread: number };

/** The young repos someone starred this year and how each grew since, read by the Worker once a day. */
export const readFinds = (login: string) => readPart<Finds>("finds", login);

/** The address someone shares; `ref` counts the visits it brings (lib/events.ts). */
export const findsLink = (login: string) => `${CARD_ORIGIN}/finds?user=${encodeURIComponent(login)}&ref=finds`;
