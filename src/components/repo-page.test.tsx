// @vitest-environment happy-dom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { afterEach, expect, it, vi } from "vitest";
import { UNBUILT } from "../../e2e/greendale-repos";
import { repoIntro, repoPageData } from "../../server/repo-view";
import { routeTree } from "../routeTree.gen";

// A repo's page opened inside the app. Regression guarded: a repo the build has no page for showing its
// name and nothing else, since the Worker sends its numbers and leaves the drawing to the browser.

vi.mock("@/lib/mode", () => ({ APP_MODE: "demo" }));
vi.mock("@/lib/demo", () => ({ DEMO: true, demoSnapshotUser: "site-owner" }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("draws the star history and the card of a repo the Worker sent only the numbers of", async () => {
  const data = repoPageData(UNBUILT.node, UNBUILT.health, [], Date.parse("2026-12-15T12:00:00Z"));
  const page = `<!doctype html><title>annex</title><div data-content="">${repoIntro(data)}<script type="application/json" data-repo-numbers>${JSON.stringify(data)}</script></div>`;
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal("fetch", async () => new Response(page, { headers: { "Content-Type": "text/html" } }));
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ["/repo/greendale/air-conditioning-annex"] }) });
  await act(async () => { await router.load(); render(<RouterProvider router={router} />, { container: document }); });
  await waitFor(() => expect(screen.getByText("+114 stars in the last 4 weeks")).toBeTruthy(), { timeout: 10_000 });
  expect(screen.getByRole("img", { name: "air-conditioning-annex as a Stard card" })).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("greendale/air-conditioning-annex");
}, 30_000);
