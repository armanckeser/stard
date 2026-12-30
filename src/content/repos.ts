import DATA from "virtual:repo-pages";
import { FRAME_BODY, FRAME_NAME, FRAME_OWNER } from "../../server/page-head";
import { REPO_PAGE_CSS, indexedOf, listView, repoHead, repoIntro, repoNumbers, repoPageData } from "../../server/repo-view";
import type { Drawn } from "./drawn";

// The most-starred repos' pages and their list, drawn from the numbers the Worker keeps, and the frame
// the Worker fills in for any other repo (worker/src/repo-page.ts).

const LISTED = 100;
const indexed = indexedOf([...DATA.top.map((repo) => repo.name), ...DATA.repos.map(({ node }) => node.nameWithOwner)]);
const byName = new Map(DATA.repos.map((repo) => [repo.node.nameWithOwner.toLowerCase(), repo]));

const styled = (html: string) => `<style>.content{${REPO_PAGE_CSS}}</style>${html}`;
const FRAME: Drawn = { html: styled(FRAME_BODY) };

/** `/repo` for no names, a repo's page for its owner and name. */
export function repos([owner, name]: string[]): Drawn | undefined {
  if (!owner) {
    const top = DATA.top.slice(0, LISTED);
    // Without numbers the Worker draws the list, in the same place.
    if (top.length === 0) return FRAME;
    const { head, body } = listView(top, top.map((repo) => ({ name: repo.name, stars: repo.stars ?? 0, ...byName.get(repo.name.toLowerCase()) })), DATA.builtAt);
    return { head, html: styled(body) };
  }
  if (owner === FRAME_OWNER && name === FRAME_NAME) return FRAME;
  const repo = byName.get(`${owner}/${name}`.toLowerCase());
  if (!repo) return undefined;
  const data = repoPageData(repo.node, repo.health, DATA.top, DATA.builtAt, indexed);
  return { head: repoHead(data), html: styled(repoIntro(data) + repoNumbers(data)) };
}
