import { expect, test } from "vitest";
import { listPage } from "./list-page.ts";

// A shared List's page. Regressions guarded: someone who opens one looking at an empty window until the app
// starts, and an address putting text of its own into the page.

const FRAME = '<html data-drawn-at="/list/stard-list"><nav>Stars</nav></html>';
const ORIGIN = "https://stard.example";
const site = async (address: Request | URL) => ((address as URL).pathname === "/list/_frame/index.html" ? new Response(FRAME, { headers: { "Content-Type": "text/html" } }) : new Response("404", { status: 404 }));

test("is the app's page for a List, with the List's own id", async () => {
  const reply = await listPage("UL_kwDOBritta=", ORIGIN, site);
  expect(reply!.status).toBe(200);
  expect(reply!.headers.get("Content-Type")).toBe("text/html");
  expect(await reply!.text()).toBe('<html data-drawn-at="/list/UL_kwDOBritta="><nav>Stars</nav></html>');
});

test.each(["%22%3E%3Cscript%3E", "a'b", "a&b", "$&"])("puts nothing of %s, which is no List's id, into the page", async (id) => {
  expect(await listPage(id, ORIGIN, site)).toBeNull();
});

test("is left to the fallback page while the site has no frame, as before its next build", async () => {
  expect(await listPage("UL_1", ORIGIN, async () => new Response("404", { status: 404 }))).toBeNull();
});
