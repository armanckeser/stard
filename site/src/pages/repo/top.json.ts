// The most-starred repos as read for this build, for the Worker's own repo pages
// (worker/src/repo-page.ts): asking GitHub for them there held each visitor for over 30 seconds.
import { REPOS } from "../../repos";

export const GET = () => Response.json(REPOS.top);
