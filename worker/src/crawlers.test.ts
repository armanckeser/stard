import { afterEach, expect, test, vi } from "vitest";
import worker from "./index.ts";

// Crawlers that train models drew ~32,000 repo pages a day and pushed the Worker past its CPU limit.
// The Worker answers them before any work; search crawlers still get pages.

vi.mock("@resvg/resvg-wasm/index_bg.wasm", () => ({ default: new Uint8Array() }));
vi.mock("./SpaceGrotesk-Bold.ttf", () => ({ default: new ArrayBuffer(0) }));
vi.mock("./ArchivoBlack-Regular.ttf", () => ({ default: new ArrayBuffer(0) }));

const context = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext;
const visit = (userAgent: string) => worker.fetch(new Request("https://stard.armanckeser.com/repo/greendale/dreamatorium", { headers: { "User-Agent": userAgent } }), { GITHUB_TOKEN: "a-token" }, context);

afterEach(() => vi.unstubAllGlobals());

test.each([
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.4; +https://openai.com/gptbot)",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/145.0.0.0 Safari/537.36 (compatible; meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler))",
  "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) Chrome/158.0.8127.88 Mobile Safari/537.36 (compatible; GoogleOther)",
])("a training crawler gets a 403 without the Worker reading anything: %s", async (userAgent) => {
  const read = vi.fn();
  vi.stubGlobal("fetch", read);
  vi.stubGlobal("caches", { default: { match: read, put: read } });
  expect((await visit(userAgent)).status).toBe(403);
  expect(read).not.toHaveBeenCalled();
});

test.each([
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot",
  "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
])("a search crawler or link preview still reaches the page: %s", async (userAgent) => {
  vi.stubGlobal("caches", { default: { match: async () => new Response("<h1>kept</h1>", { headers: { "Content-Type": "text/html", "X-Stard-Written-At": String(Date.now()) } }), put: async () => {} } });
  expect((await visit(userAgent)).status).toBe(200);
});
