import { expect, test, type Page } from "@playwright/test";
import { BUILT_SITE } from "../playwright.config";

// Moving around the built public site by its menu. Regression guarded: the page area going blank on the
// first click and staying blank. It only showed in the built files, and only after a click. A hidden page
// keeps its text, so this asks what is visible.

test.use({ baseURL: BUILT_SITE });

const MENU = [
  { link: "Insights", title: /^Early finds|early finds on GitHub$/ },
  { link: "Your taste", title: /^Your taste/ },
  { link: "2026 Wrapped", title: /Wrapped 2026|2026 in GitHub stars/ },
  { link: "Stars", title: /^Organize your GitHub stars/ },
  { link: "Dead repos", title: /^Dead GitHub stars/ },
  { link: "Play", title: /^Card games/ },
  { link: "README", title: /^GitHub profile README cards/ },
  { link: "Home", title: /^Stard: find the dead repos/ },
];

async function expectPage(page: Page, title: RegExp) {
  await expect(page).toHaveTitle(title);
  await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible();
}

for (const visitor of ["new", "returning"]) {
  for (const width of [390, 1280]) {
    // The last has no file of its own; the Worker gives it the one drawn for every List.
    for (const start of ["/hub", "/dead", "/organize", "/list/study-group"]) {
      test(`the whole menu opens from ${start} for a ${visitor} visitor at ${width} @smoke`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
        if (visitor === "returning") await page.addInitScript(() => localStorage.setItem("stard.hub.login", "abed"));
        await page.goto(start);
        // Until the app runs, a menu link is an ordinary one that loads its page.
        await expect(page.locator("[data-layout=drawn]")).toHaveCount(0);
        await page.evaluate(() => Object.assign(window, { sameDocument: true }));

        for (const { link, title } of MENU) {
          await page.getByRole("navigation").getByRole("link", { name: link, exact: true }).filter({ visible: true }).first().click();
          await expectPage(page, title);
        }
        await page.goBack();
        await expectPage(page, MENU[MENU.length - 2].title);
        expect(await page.evaluate(() => "sameDocument" in window)).toBe(true);
      });
    }
  }
}

// Regression guarded: Discover, an alternative, a guide or a post loading a whole new document, so the menu blinks away.
for (const [visitor, width] of [["new", 390], ["new", 1280], ["returning", 390], ["returning", 1280]] as const) {
  test(`Discover, an alternative, a guide and a post open without a page load for a ${visitor} visitor at ${width} @smoke`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
    if (visitor === "returning") await page.addInitScript(() => localStorage.setItem("stard.hub.login", "abed"));
    await page.goto("/hub");
    await expect(page.locator("[data-layout=drawn]")).toHaveCount(0);
    const documents: string[] = [];
    page.on("request", (request) => request.isNavigationRequest() && documents.push(request.url()));

    const press = (name: string | RegExp) => page.getByRole("link", { name, exact: typeof name === "string" }).filter({ visible: true }).first().click();
    const shows = (name: string) => expect(page.getByRole("main").getByRole("heading", { level: 1, name })).toBeVisible();

    // A phone has no Discover in its bar; Home's foot lists the same pages.
    await press(width === 390 ? "Alternatives" : "Discover");
    await shows("Open-source alternatives, ranked by health");
    await press(/^Open-source alternatives to Spotify/);
    await shows("Open-source alternatives to Spotify");
    // The table fills its page. Regression guarded: a class of the same name shrinking it on a desktop and pushing it off a phone.
    const table = page.getByRole("table");
    const beside = page.getByRole("main").getByText(/^The healthiest open-source alternative/).locator("..");
    expect((await table.locator("..").boundingBox())!.width).toBe((await beside.boundingBox())!.width);
    if (width === 1280) {
      await table.getByRole("button", { name: "Stars" }).click();
      await expect(table.getByRole("rowheader").first()).toContainText("jellyfin/jellyfin");
    }
    await press("Guides");
    await shows("Guides for GitHub stars");
    await press(/^GitHub caps star Lists at 32/);
    await shows("GitHub caps star Lists at 32");

    // A new page starts at its top, and Back returns to where you were. Stars is in the menu that never scrolls away.
    const scrolled = () => page.getByRole("main").evaluate((main) => main.scrollTop);
    await page.getByRole("main").evaluate((main) => main.scrollTo(0, 300));
    await press("Stars");
    await shows("All stars");
    expect(await scrolled()).toBe(0);
    await page.goBack();
    await shows("GitHub caps star Lists at 32");
    await expect.poll(scrolled).toBe(300);

    await press("Blog");
    await shows("Blog");
    await press(/Six days: how fast a viral repo cools off/);
    await shows("Six days: how fast a viral repo cools off");
    // The charts draw themselves once the post is open.
    await expect(page.locator("#curve svg")).toBeVisible();
    await press("Guides");
    await shows("Guides for GitHub stars");
    expect(documents).toEqual([]);
  });
}

// Regression guarded: the most-starred repos, a repo, or a link to one from another page loading a whole new document,
// and a repo with no page of its own showing its name and nothing else.
for (const [visitor, width] of [["new", 390], ["new", 1280], ["returning", 390], ["returning", 1280]] as const) {
  test(`the most-starred repos and a repo open without a page load for a ${visitor} visitor at ${width} @smoke`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
    if (visitor === "returning") await page.addInitScript(() => localStorage.setItem("stard.hub.login", "abed"));
    await page.goto("/alternatives/");
    await expect(page.locator("[data-layout=drawn]")).toHaveCount(0);
    const documents: string[] = [];
    page.on("request", (request) => request.isNavigationRequest() && documents.push(request.url()));
    const press = (name: string) => page.getByRole("link", { name, exact: true }).filter({ visible: true }).first().click();
    const shows = (name: string) => expect(page.getByRole("main").getByRole("heading", { level: 1, name })).toBeVisible();
    const starHistory = page.getByRole("img", { name: "new stars by week" });

    await press("Most-starred repos");
    await shows("The most-starred repos on GitHub");
    await press("greendale/paintball");
    await shows("greendale/paintball");
    await expect(page).toHaveTitle("paintball star history, health score and similar repos");
    await expect(starHistory).toBeVisible();
    // Regression guarded: the blog's chart styles reaching this one, which made it twice as tall.
    expect((await starHistory.boundingBox())!.height).toBe(120);
    // Names that end like a file's are pages all the same.
    for (const name of ["greendale/study-room.js", "greendale/enrollment.json"]) {
      await press(name);
      await shows(name);
      await page.goBack();
    }
    await shows("greendale/paintball");
    await press("Alternatives");
    await shows("Open-source alternatives, ranked by health");
    expect(documents).toEqual([]);
  });
}

for (const width of [390, 1280]) {
  test(`a repo the Worker fills in shows its charts and card, and the menu opens from it, at ${width} @smoke`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: 844 });
    await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
    await page.goto("/repo/greendale/air-conditioning-annex");
    await expect(page.getByRole("heading", { level: 1, name: "greendale/air-conditioning-annex" })).toBeVisible();
    await expect(page.getByRole("img", { name: "new stars by week" })).toBeVisible();
    await expect(page.getByRole("img", { name: "air-conditioning-annex as a Stard card" })).toBeVisible();
    await expect(page).toHaveTitle("air-conditioning-annex star history and health score · Stard");
    await page.evaluate(() => Object.assign(window, { sameDocument: true }));
    await page.getByRole("link", { name: "Most-starred repos", exact: true }).filter({ visible: true }).first().click();
    await expect(page.getByRole("main").getByRole("heading", { level: 1, name: "The most-starred repos on GitHub" })).toBeVisible();
    await expect(page).toHaveTitle("The most-starred GitHub repos · Stard");
    expect(await page.evaluate(() => "sameDocument" in window)).toBe(true);
    expect(errors).toEqual([]);
  });
}

// Regression guarded: an alternative's screenshot opening "No page at this address".
test("a screenshot of an alternative opens as the picture it is @smoke", async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
  await page.goto("/alternatives/datadog/");
  await expect(page.locator("[data-layout=drawn]")).toHaveCount(0);
  const loaded = page.waitForRequest((request) => request.isNavigationRequest() && request.url().endsWith(".webp"));
  await page.getByRole("main").locator('a[href$=".webp"]').first().click();
  await loaded;
});

// Regression guarded: a post's link to a repo, or a bar of its chart, loading a whole new document or opening "No page at this address".
for (const press of ['a[href^="/repo/"]', '#slow svg [role="button"], #slow svg [tabindex="0"]']) {
  test(`${press} in a post opens the repo's page in place @smoke`, async ({ page }) => {
    await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
    // The post names real repos, which this site has no numbers of.
    await page.route(/\/repo\//, async (route) => route.fulfill({ response: await route.fetch({ url: `${BUILT_SITE}/repo/greendale/paintball` }) }));
    await page.goto("/blog/star-half-life/");
    await expect(page.locator("[data-layout=drawn]")).toHaveCount(0);
    await page.evaluate(() => Object.assign(window, { sameDocument: true }));
    await page.getByRole("main").locator(press).first().click();
    await expect(page.getByRole("main").getByRole("heading", { level: 1, name: "greendale/paintball" })).toBeVisible();
    expect(new URL(page.url()).pathname).toMatch(/^\/repo\/[^/]+\/[^/]+$/);
    expect(await page.evaluate(() => "sameDocument" in window)).toBe(true);
  });
}

// Regression guarded: a page asked for past the day's limit saying only that it didn't load, with a button that can't help until tomorrow.
test("a repo asked for past the day's limit says when Stard works again @smoke", async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
  await page.goto("/repo");
  await expect(page.locator("[data-layout=drawn]")).toHaveCount(0);
  await page.route(/\/repo\/greendale\//, (route) => route.fulfill({ status: 429, contentType: "text/html", body: "<!DOCTYPE html><h1>temporarily rate limited</h1>" }));
  await page.getByRole("link", { name: "greendale/paintball", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Stard is over today's limit" })).toBeVisible();
  await expect(page.getByText(/^Works again at \d/)).toBeVisible();
});

// Regression guarded: a keyboard or a screen reader left at the top of the document after a page opened, with nothing said about it.
test("a page opened by keyboard goes on from its heading, and pointing at a link reads its page but not a repo's @smoke", async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
  await page.goto("/alternatives/");
  await expect(page.locator("[data-layout=drawn]")).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  const read: string[] = [];
  page.on("request", (request) => read.push(new URL(request.url()).pathname));

  await page.getByRole("link", { name: "Most-starred repos", exact: true }).first().hover();
  await page.getByRole("link", { name: /^Open-source alternatives to Spotify/ }).hover();
  await expect.poll(() => read).toContain("/alternatives/spotify/");
  expect(read).not.toContain("/repo");

  await page.getByRole("link", { name: "Guides", exact: true }).first().focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Guides for GitHub stars" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("main").getByRole("link").first()).toBeFocused();
});

for (const motion of ["no-preference", "reduce"] as const) {
  test(`pages ${motion === "reduce" ? "change at once" : "fade"} when motion is ${motion}, and never the game or a filter @smoke`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
    await page.addInitScript(() => {
      const fades: string[] = [];
      Object.assign(window, { fades });
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = (update) => (fades.push(location.pathname), start(update));
    });
    await page.goto("/guides/");
    await expect(page.locator("[data-layout=drawn]")).toHaveCount(0);
    const press = (name: string) => page.getByRole("link", { name, exact: true }).filter({ visible: true }).first().click();
    await press("Blog");
    await expect(page.getByRole("heading", { level: 1, name: "Blog" })).toBeVisible();
    await press("Play");
    await expect(page.getByRole("heading", { level: 1, name: "Play your stars" })).toBeVisible();
    await press("Home");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { fades: string[] }).fades)).toEqual(motion === "reduce" ? [] : ["/blog/"]);
  });
}

// Regression guarded: the menu beside an empty page until the app starts, where the file holds no page or a stranger's.
for (const { who, path } of [
  { who: "a returning visitor", path: "/hub" },
  { who: "a returning visitor", path: "/organize" },
  { who: "someone a link is about", path: "/finds?user=abed" },
  { who: "anyone", path: "/explore" },
  { who: "anyone", path: "/list/study-group" },
]) {
  test(`${path} holds a page's place for ${who} until the app starts @smoke`, async ({ page }) => {
    if (who === "a returning visitor") await page.addInitScript(() => localStorage.setItem("stard.hub.login", "abed"));
    let start = () => {};
    const started = new Promise<void>((resolve) => (start = resolve));
    await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
    await page.route(/\/assets\/.*\.js/, async (route) => { await started; await route.continue(); });
    await page.goto(path, { waitUntil: "commit" });
    const shape = page.locator("[data-page-shape]:visible");
    await expect(shape).toHaveCount(1);
    await expect(page.getByRole("navigation", { name: "Stard" }).filter({ visible: true }).first()).toBeVisible();
    await expect(page.locator("main h1:visible")).toHaveCount(0);
    start();
    await expect(page.locator("[data-layout=drawn]")).toHaveCount(0);
    await expect(page.locator("[data-page-shape]")).toHaveCount(0);
  });
}

// Regression guarded: a page opened a second time being written anew when its file had been read again. Focus fell
// back to the document, as would a table's order or a chart drawn into the page.
test("a page keeps its focus when Forward opens it again @smoke", async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
  await page.goto("/guides/");
  await expect(page.locator("[data-layout=drawn]")).toHaveCount(0);
  await page.getByRole("link", { name: /^GitHub caps star Lists at 32/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "GitHub caps star Lists at 32" })).toBeFocused();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Guides for GitHub stars" })).toBeFocused();
  const again = page.waitForResponse((reply) => reply.url().endsWith("/guides/github-star-lists-limit/"));
  await page.goForward();
  await (await again).finished();
  await page.waitForTimeout(300);
  await expect(page.getByRole("heading", { level: 1, name: "GitHub caps star Lists at 32" })).toBeFocused();
});

// Regression guarded: the address, the tab and the menu moving on to another page of the same kind while the old
// one's words stayed.
for (const { kind, from, to } of [
  { kind: "guide", from: "/guides/github-star-lists-limit/", to: "/guides/" },
  { kind: "post", from: "/blog/famous-and-quiet/", to: "/blog/" },
  { kind: "alternatives page", from: "/alternatives/notion/", to: "/alternatives/" },
]) {
  test(`a ${kind} opened from another one shows its own words @smoke`, async ({ page }) => {
    await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
    await page.goto(from);
    await expect(page.locator("[data-layout=drawn]")).toHaveCount(0);
    const before = await page.locator("main h1").textContent();
    const link = page.locator(`main [data-content] a[href^="${to}"]:not([href="${to}"]):not([href="${from}"]):visible`).first();
    const address = (await link.getAttribute("href"))!;
    await link.click();
    await expect(page).toHaveURL(address);
    const file = await (await page.request.get(address)).text();
    const heading = /<h1[^>]*>(.*?)<\/h1>/s.exec(file)![1].replace(/<[^>]+>/g, "").replaceAll("&amp;", "&").replace(/&#(39|x27);/g, "'");
    await expect(page.locator("main h1")).toHaveText(heading);
    expect(heading).not.toBe(before);
  });
}
