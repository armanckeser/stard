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
