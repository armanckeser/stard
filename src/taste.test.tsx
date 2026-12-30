// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { routeTree } from "./routeTree.gen";

// The Your taste page (/explore) on the public demo, with GitHub faked at the network.
// Regressions guarded: the owner's stars shown as if they were the visitor's, a shared link that opens
// on someone else or on another picture than the one shared, and a stars-table link that falls back to
// the visitor's own stars.

vi.mock("@/lib/mode", () => ({ APP_MODE: "demo" }));
vi.mock("@/lib/demo", () => ({ DEMO: true, demoSnapshotUser: "site-owner" }));
vi.mock("@/lib/demo-seed", () => ({
  DRAWN_AT: 0,
  demoSeed: () => ({
    repos: Array.from({ length: 4 }, (_, i) => ({ id: `s${i}`, github_id: i, name: `own${i}`, full_name: `owner/own${i}`, url: "", language: "Rust", stars: 5, forks: 0, topics: null, starred_at: "2026-02-01T00:00:00Z", is_archived: false, pushed_at: new Date().toISOString(), health_score: 8, health_data: { commit_recency: 9 } })),
    lists: [], list_items: [],
  }),
}));

const star = (id: number, language: string, archived = false) => ({
  starred_at: `2026-0${1 + (id % 9)}-03T00:00:00Z`,
  repo: { id, node_id: `R_${id}`, name: `repo${id}`, full_name: `greendale/repo${id}`, owner: { login: "greendale" }, description: null, html_url: "", homepage: null, language, stargazers_count: id * 1000, forks_count: 0, topics: [], archived, pushed_at: new Date().toISOString(), created_at: null },
});
const STARS = [...Array.from({ length: 5 }, (_, i) => star(i + 1, "Go")), star(12, "Zig", true)];

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("ResizeObserver", class { constructor(private told: (entries: unknown[]) => void) {} observe() { this.told([{ contentRect: { width: 900 } }]); } unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("fetch", async (input: string) => {
    const address = String(input);
    if (address.includes("/users/abed/starred") || address.includes("/users/troy/starred")) return Response.json(STARS);
    if (address.includes("/users/shirley/starred")) return Response.json([]);
    if (address.includes("/users/pierce/starred")) return Response.json({}, { status: 404 });
    return Response.json({}, { status: 502 });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function open(address: string) {
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [address] }) });
  await act(async () => { await router.load(); render(<RouterProvider router={router} />, { container: document }); });
  return router;
}
const heading = (name: string | RegExp) => screen.findByRole("heading", { level: 1, name }, { timeout: 30_000 });
const post = async () => {
  const toggle = () => act(async () => { fireEvent.click(screen.getByRole("button", { name: "Share", hidden: true })); });
  await toggle();
  const fields = new URL((await screen.findByRole("menuitem", { name: "X" }) as HTMLAnchorElement).href).searchParams;
  await toggle();
  return fields;
};
const typeName = async (name: string) => {
  fireEvent.change(screen.getByLabelText("GitHub username"), { target: { value: name } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Show me" })); });
};

it("opens on the owner's stars as an example, then on the visitor's own once they type their name", async () => {
  await open("/explore");
  await heading("site-owner's first 4 stars, all Rust");
  expect(screen.getByText(/^Report for/).textContent).toBe("Report for @site-owner");
  expect(screen.queryByText(/for health/)).toBeNull();
  await typeName("@abed");
  await heading("Your first 6 stars, mostly Go");
  expect(screen.queryByText(/^Report for/)).toBeNull();
  expect(document.body.innerHTML).not.toContain("owner/own0");
}, 60_000);

it("speaks of someone else by name and shares the picture that is on screen", async () => {
  await open("/explore?user=abed&ref=taste");
  await heading("abed's first 6 stars, mostly Go");
  expect((await post()).get("text")).toBe("abed's first 6 stars, mostly Go. abed's GitHub stars, one dot each:");
  expect((await post()).get("url")).toBe("https://stard.armanckeser.com/explore?user=abed&ref=taste");

  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Still alive" })); });
  await heading("5 of abed's 6 stars shipped this week");
  expect((await post()).get("url")).toBe("https://stard.armanckeser.com/explore?user=abed&by=alive&ref=taste");
  cleanup();
  await open("/explore?user=abed&by=alive&ref=taste");
  await heading("5 of abed's 6 stars shipped this week");
}, 60_000);

it("keeps showing that person when a color leads to the stars table", async () => {
  localStorage.setItem("stard.hub.login", "troy");
  await open("/explore?user=abed");
  await heading("abed's first 6 stars, mostly Go");
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /^Go 5$/ })); });
  const link = new URL((within(screen.getByText(/In All stars/)).getByRole("link", { name: "Go" }) as HTMLAnchorElement).href);
  expect([link.pathname, link.searchParams.get("language"), link.searchParams.get("user")]).toEqual(["/organize", "+Go", "abed"]);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Back to your stars" })); });
  await heading("Your first 6 stars, mostly Go");
}, 60_000);

it("lets the keyboard walk the dots and open one", async () => {
  await open("/explore?user=abed");
  await heading("abed's first 6 stars, mostly Go");
  const dots = screen.getByRole("application", { name: /6 stars, one dot each/ });
  const said = () => dots.querySelector("[aria-live]")!.textContent;
  await act(async () => { fireEvent.keyDown(dots, { key: "ArrowLeft" }); });
  expect(said()).toMatch(/^greendale\/repo5, Go, starred June 2026, updated this week$/);
  await act(async () => { fireEvent.keyDown(dots, { key: "ArrowLeft" }); });
  expect(said()).toMatch(/^greendale\/repo4, /);
  await act(async () => { fireEvent.keyDown(dots, { key: "Enter" }); });
  expect(await screen.findByRole("dialog", { name: /greendale\/repo4/ })).toBeTruthy();
}, 60_000);

it.each([
  ["pierce", "No GitHub user called pierce."],
  ["shirley", "shirley hasn't starred anything public."],
])("says why %s has no picture and asks for another name", async (login, message) => {
  await open(`/explore?user=${login}`);
  await heading(message);
  await typeName("abed");
  await heading("Your first 6 stars, mostly Go");
}, 60_000);
