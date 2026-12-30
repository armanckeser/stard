import type { PageHead } from "../../server/page-head";
import { alternatives } from "./alternatives";
import { article, articleIndex } from "./articles";
import { repos } from "./repos";

// Every content page as the build draws it. Only the build runs this: it holds all the words of every page.

/** The frame the Worker fills in has no tags of its own. */
export type Drawn = { head?: PageHead; html: string };

/** The page at an address, which may come with or without the slash at its end. */
export async function drawnContent(address: string): Promise<Drawn | undefined> {
  const [section, ...rest] = address.split("/").filter(Boolean);
  if (section === "guides" || section === "blog") return rest.length ? article(section, rest[0]) : articleIndex(section);
  if (section === "alternatives") return alternatives(`/${["alternatives", ...rest].join("/")}/`);
  if (section === "repo") return repos(rest);
  return undefined;
}
