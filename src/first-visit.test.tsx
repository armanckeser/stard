// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { routeTree } from "./routeTree.gen";

// The public demo, opened on its owner's snapshot. GitHub and the Worker are faked at the network.
// Regression guarded: a visitor typed their name on the home page, and Play, Profile, All Stars
// and Battle all opened on the owner's name (first-run review, 2026-12-25).

const repo = (owner: string, id: number, archived: boolean) => ({
  id, node_id: `R_${id}`, name: `repo${id}`, full_name: `${owner}/repo${id}`, owner: { login: owner }, description: null, html_url: `https://github.com/${owner}/repo${id}`,
  homepage: null, language: "Go", stargazers_count: id, forks_count: 0, topics: [], archived, pushed_at: new Date().toISOString(), created_at: null,
});

vi.mock("@/lib/mode", () => ({ APP_MODE: "demo" }));
vi.mock("@/lib/demo", () => ({
  DEMO: true,
  demoSnapshotUser: "site-owner",
}));
vi.mock("@/lib/demo-seed", () => ({
  demoSeed: () => ({
    repos: [{ id: "1", github_id: 1, name: "stard", full_name: "armanckeser/stard", owner: "armanckeser", url: "https://github.com/armanckeser/stard", stars: 9, forks: 0, is_archived: false, pushed_at: new Date().toISOString() }],
    lists: [{ id: "L1", name: "Owner's List", is_private: false }],
    list_items: [{ id: "I1", list_id: "L1", repo_id: "1" }],
  }),
}));
vi.mock("@/components/battle/lineup3d", () => ({ default: () => null }));
vi.mock("@/components/battle/board3d", () => ({ default: () => null }));

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("fetch", async (input: string) => {
    if (input.includes("api.github.com/users/octo-visitor/starred")) {
      return Response.json([1, 2, 3].map((n) => ({ starred_at: "2026-05-01T00:00:00Z", repo: repo("maker", n + 10, n === 1) })));
    }
    if (input.includes("/api/lists")) return Response.json({ lists: [] });
    return Response.json({ error: "Not in this test." }, { status: 502 });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("opens every page with the name typed on the home page", async () => {
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ["/hub"] }) });
  await act(async () => { await router.load(); render(<RouterProvider router={router} />, { container: document }); });
  const go = (to: string) => act(async () => { await router.navigate({ to }); });
  const field = async (label: string) => ((await screen.findByLabelText(label)) as HTMLInputElement).value;

  // Before a name is typed: the star link is there although the owner starred Stard, and the Lists, on the Stars pages only, say whose they are.
  expect((await screen.findAllByRole("link", { name: "Star Stard" }, { timeout: 30_000 })).length).toBeGreaterThan(0);
  expect(screen.queryByText("An example: @site-owner's Lists.")).toBeNull();
  await go("/dead");
  expect((await screen.findAllByText("An example: @site-owner's Lists.")).length).toBeGreaterThan(0);
  await go("/run");
  expect(await field("Your GitHub username")).toBe("");
  await go("/battle");
  expect(await field("Your GitHub username")).toBe("");

  await go("/hub");
  fireEvent.change(await screen.findByLabelText("GitHub username"), { target: { value: "octo-visitor" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Go" })); });

  await go("/run");
  expect(await field("Your GitHub username")).toBe("octo-visitor");
  await go("/battle");
  expect(await field("Your GitHub username")).toBe("octo-visitor");

  await go("/compose");
  expect(await field("GitHub username")).toBe("octo-visitor");
  // The README's cards name the visitor and lead with their repos, and nothing is left of the owner's.
  await waitFor(() => expect(document.body.innerHTML).toContain("maker%2Frepo13"));
  expect(document.body.innerHTML).toMatch(/card\/trainer\.svg\?[^"]*user=octo-visitor/);
  expect(document.body.innerHTML).toMatch(/card\/top4\.svg\?[^"]*user=octo-visitor/);
  expect(document.body.innerHTML).not.toContain("site-owner");

  await go("/organize");
  expect(await screen.findByText("1 of your 3 stars is archived.")).toBeTruthy();
  expect(screen.getByText("Showing @octo-visitor")).toBeTruthy();
  // Each page's code is loaded, and compiled, on its first visit.
}, 60_000);
