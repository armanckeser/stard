import { expect, test } from "@playwright/test";
import { BUILT_SITE } from "../playwright.config";

// Discover inside the app. Regression guarded: pressing it, a guide or a post loading a whole new
// document, so the menu blinks away and every page starts over.

test.use({ baseURL: BUILT_SITE });

for (const width of [390, 1280]) {
  test(`guides and posts open without a page load at ${width} @smoke`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
    await page.goto("/hub");
    await expect(page.locator("[data-layout=drawn]")).toHaveCount(0);
    const documents: string[] = [];
    page.on("request", (request) => request.isNavigationRequest() && documents.push(request.url()));

    const press = (name: string | RegExp) => page.getByRole("link", { name, exact: typeof name === "string" }).filter({ visible: true }).first().click();
    const shows = (name: string) => expect(page.getByRole("main").getByRole("heading", { level: 1, name })).toBeVisible();

    // A phone has no Discover in its bar; Home's foot lists the same pages.
    await press(width === 390 ? "Guides" : "Discover");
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
