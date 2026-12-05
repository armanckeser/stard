import { REPOS } from "../repos";
import { urlset } from "../sitemap";

// The repo pages built with the site; the Worker's /repo/sitemap.xml names the list and its top 100.
export const GET = () => urlset(REPOS.repos.map(({ node }) => `/repo/${node.nameWithOwner}`));
