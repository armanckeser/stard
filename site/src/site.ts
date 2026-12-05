import { SITE_ORIGIN } from "../../server/site.ts";

export const SITE = SITE_ORIGIN;
export const url = (path: string) => `${SITE}${path}`;
