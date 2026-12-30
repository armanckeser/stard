import { createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server";
import { createServerEntry } from "@tanstack/react-start/server-entry";

// Only the build runs this, to draw the pages. A guide, a post or an alternatives page carries its styles, so it paints without
// a second trip for them. The app's screens link to theirs: carried in every page, they held the stars
// table's code back by a quarter of a second on a slow phone (docs/ONE-APP.md).
const READ = /^\/(guides|blog|alternatives)\//;

const draw = createStartHandler({
  handler: defaultStreamHandler,
  inlineCss: ({ request }) => READ.test(new URL(request.url).pathname),
});

export default createServerEntry({ fetch: (request, options) => draw(request, options) });
