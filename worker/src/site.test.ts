import { expect, test } from "vitest";
import { siteOf } from "./site.ts";

// The Worker carrying the site's files itself. Regressions guarded: a page asked for by its file's name
// coming back as a redirect, which every caller would take for a missing page, and a wrong address
// answering with an empty window, since these files bring no page for that.

// As Cloudflare serves a folder of files: by the page's address, and a file's own name redirects to that.
const FILES: Record<string, string> = { "/repo": "the list", "/repo/_frame/": "the frame", "/repo/vercel/next.js": "next.js", "/404": "No page at this address" };
const files = {
  fetch: async (address: Request | URL) => {
    const { pathname } = new URL(address instanceof Request ? address.url : address);
    if (pathname.endsWith(".html")) return new Response(null, { status: 307, headers: { Location: pathname.replace(/(index)?\.html$/, "") } });
    return pathname in FILES ? new Response(FILES[pathname], { headers: { "Content-Type": "text/html" } }) : new Response(null, { status: 404 });
  },
};
const at = (path: string) => new URL(path, "https://stard.example");

test.each([
  ["/repo.html", "the list"],
  ["/repo/_frame/index.html", "the frame"],
  ["/repo/vercel/next.js.html", "next.js"],
])("%s is read as the page it is", async (path, words) => {
  const reply = await siteOf(files)(at(path));
  expect([reply.status, await reply.text()]).toEqual([200, words]);
});

test.each([at("/no/such/page"), new Request(at("/no/such/page"))])("a wrong address gets the page for one, and stays a 404", async (address) => {
  const reply = await siteOf(files)(address);
  expect([reply.status, await reply.text(), reply.headers.get("Content-Type")]).toEqual([404, "No page at this address", "text/html"]);
});
