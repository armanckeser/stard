import { createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server";
import { createServerEntry } from "@tanstack/react-start/server-entry";
import { FRAME_BODY, FRAME_HEAD } from "../server/page-head";

// Only the build runs this, to draw the pages. A guide, a post, an alternatives page or a repo's carries its styles, so it paints without
// a second trip for them. The app's screens link to theirs: carried in every page, they held the stars
// table's code back by a quarter of a second on a slow phone (docs/ONE-APP.md).
const READ = /^\/(guides|blog|alternatives|repo)\//;

const draw = createStartHandler({
  handler: defaultStreamHandler,
  inlineCss: ({ request }) => READ.test(new URL(request.url).pathname),
});

/** The page the Worker fills in, with the place for the tags of the page it becomes. */
async function drawPage(...[request, options]: Parameters<typeof draw>): Promise<Response> {
  const reply = await draw(request, options);
  const html = await reply.text();
  return new Response(html.includes(FRAME_BODY) ? html.replace("</head>", () => `${FRAME_HEAD}</head>`) : html, reply);
}

export default createServerEntry({ fetch: drawPage });
