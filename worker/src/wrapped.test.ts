import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { PAGE_TEXT } from "../../server/previews.ts";
import { HOST, NOBODY, STARGAZER, fakeGitHubWhere, type FakeGitHub } from "./fake-github.test-helper.ts";
import { DomRewriter } from "./html-rewriter.test-helper.ts";
import { callWorker, memoryCaches } from "./worker-host.test-helper.ts";

// "Your 2026 in stars" through the Worker's own router (worker/src/wrapped.ts), with
// GitHub and the static site faked at the network. Every account is invented.

vi.mock("@resvg/resvg-wasm/index_bg.wasm", () => ({ default: new Uint8Array() }));
vi.mock("./SpaceGrotesk-Bold.ttf", () => ({ default: new ArrayBuffer(0) }));
vi.mock("./ArchivoBlack-Regular.ttf", () => ({ default: new ArrayBuffer(0) }));

// The page the static host answers with: the app's own, as the build draws it (src/drawn-pages.test.tsx).
const SITE_PAGE =
  `<!DOCTYPE html><html><head><title>Stard</title><meta name="description" content="Front."/><meta property="og:title" content="Stard"/><meta property="og:url" content="https://stard.armanckeser.com/wrapped"/>` +
  `<link rel="canonical" href="https://stard.armanckeser.com/wrapped"/></head><body><nav aria-label="Stard"></nav><main><noscript ${PAGE_TEXT}=""></noscript></main></body></html>`;

let github: FakeGitHub;
// Points GitHub says are left, sent with each GraphQL reply.
let pointsLeft = 5000;

beforeEach(() => {
  // Inside the year Wrapped counts, so the words are the same whenever the tests run.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
  pointsLeft = 5000;
  github = fakeGitHubWhere({ noPlay: [] });
  vi.stubGlobal("caches", memoryCaches());
  vi.stubGlobal("HTMLRewriter", DomRewriter);
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const address = input instanceof Request ? input.url : String(input);
    if (address === "https://api.github.com/graphql") {
      const reply = await github.fetch(input, init);
      const headers = new Headers(reply.headers);
      headers.set("x-ratelimit-remaining", String(pointsLeft));
      headers.set("x-ratelimit-reset", String(Math.floor(Date.now() / 1000) + 600));
      return new Response(reply.body, { status: reply.status, headers });
    }
    // The static host answers a page it has no file for with its fallback page and a 404.
    if (/\/(404\.html|wrapped|list\/[^/]+)$/.test(address)) return new Response(SITE_PAGE, { status: 404, headers: { "Content-Type": "text/html" } });
    return new Response(null, { status: 404 });
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** What is read without JavaScript, which the app replaces. */
const mainOf = (html: string) => /<noscript data-page-text[^>]*>([\s\S]*?)<\/noscript>/.exec(html)?.[1] ?? "";

describe("a Wrapped page", () => {
  test("is the app's page, with the tags a link preview reads and the year as text", async () => {
    // Regression guarded: the app's page answering for a person with the front page's title, address and
    // text, so previews and search results name nobody.
    const { status, text, headers } = await callWorker(`/wrapped/${HOST}`);
    expect(status).toBe(200);
    expect(headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(text).toContain('<nav aria-label="Stard"');
    expect(text).toContain(`<title>${HOST}'s 2026 in GitHub stars · Stard</title>`);
    expect(text).toContain(`<meta property="og:image" content="https://stard.armanckeser.com/api/card/wrapped/poster.png?user=${HOST}" />`);
    expect(text).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(text).toContain(`<link rel="canonical" href="https://stard.armanckeser.com/wrapped/${HOST}" />`);
    expect(text.match(/og:title/g)).toHaveLength(1);
    expect(text.match(/name="description"/g)).toHaveLength(1);
    const main = mainOf(text);
    expect(main).toContain(`<h1>${HOST}'s 2026 in GitHub stars so far</h1>`);
    expect(main).toContain("3 repos, mostly JavaScript, peak in August.");
    expect(main).toContain("This one sums up what you starred");
    expect(main).not.toContain("Find the dead repos");
  });

  test("asks for a username at /wrapped, under its own title and address", async () => {
    const { status, text } = await callWorker("/wrapped");
    expect(status).toBe(200);
    expect(text).toContain("<title>GitHub Wrapped 2026 for your stars · Stard</title>");
    expect(text).toContain('<link rel="canonical" href="https://stard.armanckeser.com/wrapped" />');
    // The heading is in the screen the file was drawn with; a second one here would be a page with two.
    expect(mainOf(text)).toContain("Every Wrapped sums up commits");
    expect(mainOf(text)).not.toContain("<h1>");
    expect(github.usersRead).toEqual([]);
  });

  test("says there is no such user, with a 404", async () => {
    const { status, text } = await callWorker(`/wrapped/${NOBODY}`);
    expect(status).toBe(404);
    expect(mainOf(text)).toContain(`No GitHub user called ${NOBODY}`);
    expect(text).toContain('<link rel="canonical" href="https://stard.armanckeser.com/wrapped" />');
  });

  test("answers a name GitHub can't have with a 404, and nothing of it in the page", async () => {
    const { status, text } = await callWorker("/wrapped/%3Cscript%3E");
    expect(status).toBe(404);
    expect(mainOf(text)).toContain("<h1>That isn't a GitHub username</h1>");
    expect(text).not.toContain("%3Cscript%3E");
  });

  test("shows nothing of an account that asked not to be read", async () => {
    const secrets = { NO_PLAY: HOST };
    const page = await callWorker(`/wrapped/${HOST}`, undefined, secrets);
    expect(page.status).toBe(403);
    expect(mainOf(page.text)).toContain("This account asked Stard not to read its stars.");
    expect(page.text).not.toContain("3 repos");
    expect((await callWorker(`/api/wrapped/stats?user=${HOST}`, undefined, secrets)).status).toBe(403);
    expect(github.usersRead).toEqual([]);
  });

  test("keeps no page when GitHub doesn't answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    github = { ...github, fetch: async () => new Response("down", { status: 500 }) };
    const { status, text, headers } = await callWorker(`/wrapped/${HOST}`);
    expect(status).toBe(502);
    expect(headers.get("Cache-Control")).toBe("no-store");
    expect(mainOf(text)).toContain("<h1>GitHub didn't answer</h1>");
  });

  test("has one address per person: GitHub's spelling", async () => {
    const typed = HOST.toUpperCase();
    const { fetch } = github;
    // GitHub answers any spelling with its own; the fake repeats the one it was asked for.
    github = { ...github, fetch: async (...request) => new Response((await (await fetch(...request)).text()).replaceAll(typed, HOST)) };
    const { status, headers } = await callWorker(`/wrapped/${typed}`);
    expect(status).toBe(301);
    expect(headers.get("Location")).toBe(`https://stars-demo.example/wrapped/${HOST}`);
  });

  test("sends /wrapped?user= to the typed user's page", async () => {
    const { status, headers } = await callWorker("/wrapped?user=%40study-group-annie");
    expect(status).toBe(302);
    expect(headers.get("Location")).toBe("https://stars-demo.example/wrapped/study-group-annie");
  });

  test("reads GitHub once for the page and its card", async () => {
    // Regression guarded: each of the page, the SVG and the PNG reading up to 10 pages of stars on the shared token.
    await callWorker(`/wrapped/${HOST}`);
    await callWorker(`/api/card/wrapped.svg?user=${HOST}`);
    await callWorker(`/api/card/wrapped.svg?user=${HOST.toUpperCase()}`);
    expect(github.usersRead).toEqual([HOST]);
  });
});

describe("the Wrapped card", () => {
  test("is served for a README", async () => {
    const { status, text, headers } = await callWorker(`/api/card/wrapped.svg?user=${HOST}`);
    // The landscape card is retired; old README embeds land on the deck's poster.
    expect(status).toBe(302);
    expect(headers.get("Location")).toContain(`/api/card/wrapped/poster.png?user=${HOST}`);
    expect(text).toBe("");
  });

  test("reads no more than 10 pages and shows the count as 1,000+", async () => {
    const { text } = await callWorker(`/api/wrapped/stats?user=${STARGAZER}`);
    expect(JSON.parse(text).stats.capped).toBe(true);
    expect(github.usersRead.length).toBe(10);
  });

  test("answers the year as data for the app: the numbers, the slides there are and the stories", async () => {
    const { status, text } = await callWorker(`/api/wrapped/stats?user=${HOST}`);
    expect(status).toBe(200);
    expect(JSON.parse(text)).toMatchObject({ login: HOST, stats: { year: 2026, count: 3, soFar: true }, slides: ["type", "card"], stories: [] });
    expect((await callWorker(`/api/wrapped/stats?user=${NOBODY}`)).status).toBe(404);
  });

  test("answers early finds to a page on any address, since the npx and self-hosted builds ask from their own", async () => {
    const { status, text, headers } = await callWorker(`/api/wrapped/finds?user=${HOST}`);
    expect(status).toBe(200);
    expect(JSON.parse(text)).toMatchObject({ login: HOST, year: 2026, finds: [] });
    expect(headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect((await callWorker("/api/wrapped/finds?user=not%20a%20name")).status).toBe(400);
  });

  test("says when to come back while GitHub's points are low, and keeps nothing", async () => {
    pointsLeft = 20;
    // Any reply tells the Worker how many points are left.
    await callWorker(`/api/card/wrapped.svg?user=${HOST}`);
    const { status, text, headers } = await callWorker("/api/card/wrapped.svg?user=study-group-annie");
    expect(status).toBe(503);
    expect(text).toMatch(/GitHub is busy\. Try again in \d+ minutes\./);
    expect(headers.get("Cache-Control")).toBe("no-store");
  });

  // The two busy tests come last: the Worker remembers what GitHub said is left for as long as it runs.
  test("keeps no page while GitHub is busy", async () => {
    pointsLeft = 20;
    await callWorker(`/api/card/wrapped.svg?user=${HOST}`);
    const { status, text, headers } = await callWorker("/wrapped/study-group-annie");
    expect(status).toBe(503);
    expect(headers.get("Cache-Control")).toBe("no-store");
    expect(mainOf(text)).toMatch(/GitHub is busy\. Try again in \d+ minutes\./);
  });
});

test("a shared List's page is the app, with a 200", async () => {
  // Regression guarded: /list/<id> answering with the static host's 404, so link checkers called shared Lists dead.
  const { status, text } = await callWorker("/list/UL_study-group-britta_legends");
  expect(status).toBe(200);
  expect(text).toBe(SITE_PAGE);
});
