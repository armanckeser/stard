import { FRAME_LIST } from "../../server/page-head.ts";
import type { Site } from "./site.ts";

// A shared List's page, /list/<id>. The static host has no page for each id. The page is the app, drawn
// once for all of them, and it gets the List's own id here.

export const LIST_PAGE_PATH = /^\/list\/([^/]+)\/?$/;
const FRAME_PATH = "/list/_frame/index.html";
// GitHub's ids and Stard's own. Anything else is no List, and stays out of the page.
const LIST_ID = /^[\w=-]+$/;

/** The page for a List's address, or null when the site has no frame for one. */
export async function listPage(id: string, origin: string, site: Site): Promise<Response | null> {
  if (!LIST_ID.test(id)) return null;
  const frame = await site(new URL(FRAME_PATH, origin));
  if (!frame.ok) return null;
  return new Response((await frame.text()).replaceAll(FRAME_LIST, id), { headers: frame.headers });
}
