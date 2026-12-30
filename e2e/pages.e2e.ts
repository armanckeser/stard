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
    // The last has no file of its own and gets 404.html.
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

// Regression guarded: an alternative's or a post's link, or a bar of a post's chart, to a page the app doesn't have, or an alternative's screenshot, opening "No page at this address".
for (const { from, press, to } of [
  { from: "/alternatives/spotify/", press: 'a[href^="/repo/"]', to: "/repo/" },
  { from: "/alternatives/datadog/", press: 'a[href$=".webp"]', to: "/alternatives/datadog/" },
  { from: "/blog/star-half-life/", press: 'a[href^="/repo/"]', to: "/repo/" },
  { from: "/blog/star-half-life/", press: '#slow svg [role="button"], #slow svg [tabindex="0"]', to: "/repo/" },
]) {
  test(`${press} on ${from} leaves for the site that has ${to} @smoke`, async ({ page }) => {
    await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
    await page.goto(from);
    await expect(page.locator("[data-layout=drawn]")).toHaveCount(0);
    const loaded = page.waitForRequest((request) => request.isNavigationRequest() && new URL(request.url()).pathname.startsWith(to));
    await page.getByRole("main").locator(press).first().click();
    await loaded;
  });
}
