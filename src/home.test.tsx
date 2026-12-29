// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { routeTree } from "./routeTree.gen";

// Home on the public demo, with GitHub and the Worker faked at the network.
// Regressions guarded: one slow or failed read emptying the page, and a look at someone else's
// stars replacing the visitor's own name.

vi.mock("@/lib/mode", () => ({ APP_MODE: "demo" }));
vi.mock("@/lib/demo", () => ({ DEMO: true, demoSnapshotUser: "site-owner" }));
vi.mock("@/components/battle/lineup3d", () => ({ default: () => null }));

const star = (id: number, archived: boolean) => ({
  starred_at: "2026-05-01T00:00:00Z",
  repo: { id, node_id: `R_${id}`, name: `repo${id}`, full_name: `greendale/repo${id}`, owner: { login: "greendale" }, description: null, html_url: "", homepage: null, language: "Go", stargazers_count: id, forks_count: 0, topics: [], archived, pushed_at: new Date().toISOString(), created_at: null },
});
const ANSWERS: [string, () => Response][] = [
  ["/starred", () => Response.json([star(1, true), star(2, true), star(3, false)])],
  ["/api/wrapped/finds", () => Response.json({ login: "x", year: 2026, unread: 0, finds: [{ fullName: "greendale/paintball", at: 0, then: 83, now: 7272, points: [] }] })],
  ["/api/wrapped/stats", () => Response.json({ login: "x", stats: { year: 2026, starType: { klass: "archivist", fact: "" } } })],
];
let down: string[];

beforeEach(() => {
  localStorage.clear();
  down = [];
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("fetch", async (input: string) => {
    const answer = ANSWERS.find(([part]) => String(input).includes(part));
    return answer && !down.includes(answer[0]) ? answer[1]() : Response.json({ error: "Down." }, { status: 502 });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function open(address: string) {
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [address] }) });
  await act(async () => { await router.load(); render(<RouterProvider router={router} />, { container: document }); });
}
// In the page itself: the navigation has links of the same names.
const link = async (name: RegExp) => (await within(await screen.findByRole("main", {}, { timeout: 30_000 })).findByRole("link", { name }, { timeout: 30_000 })).getAttribute("href");

it("tells the visitor one fact from each part of Stard, each leading there", async () => {
  localStorage.setItem("stard.hub.login", "jeff");
  await open("/hub");
  expect(await link(/^2 of them died\./)).toBe("/dead?user=jeff");
  expect(await link(/^You starred paintball at 83 ?\. It has 7,272/)).toBe("/finds?user=jeff");
  expect(await link(/^2026 made you an Archivist/)).toBe("/wrapped/jeff");
  // The rail has a Play link too, which leads to the Play page.
  expect(within(screen.getByRole("main")).getByRole("link", { name: "Play" }).getAttribute("href")).toBe("/run?me=jeff");
  expect(screen.getByText("3 stars")).toBeTruthy();
}, 60_000);

it("still leads everywhere when a read fails", async () => {
  down = ["/starred", "/api/wrapped/finds", "/api/wrapped/stats"];
  await open("/hub?user=britta");
  expect(await link(/^Dead repos/)).toBe("/dead?user=britta");
  expect(await link(/^Early finds/)).toBe("/finds?user=britta");
  expect(await link(/^2026 Wrapped/)).toBe("/wrapped/britta");
}, 60_000);

it("keeps the visitor's name when they look up someone from another person's page", async () => {
  localStorage.setItem("stard.hub.login", "jeff");
  await open("/hub?user=britta");
  await screen.findByRole("heading", { level: 1, name: "britta" }, { timeout: 30_000 });
  fireEvent.change(screen.getByLabelText("GitHub username"), { target: { value: "shirley" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Look up" })); });
  expect(await screen.findByRole("heading", { level: 1, name: "shirley" })).toBeTruthy();
  expect(await link(/^They starred paintball/)).toBe("/finds?user=shirley");
  expect(localStorage.getItem("stard.hub.login")).toBe("jeff");
}, 60_000);

it("shows a first visit an example's report without asking GitHub or the Worker for anything", async () => {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (input: string) => { asked.push(String(input)); return Response.json({}); });
  await open("/hub");
  expect(await screen.findByRole("heading", { name: "Report for @armanckeser" }, { timeout: 30_000 })).toBeTruthy();
  expect(await link(/^13 of these stars died\./)).toBe("/dead?user=armanckeser");
  expect(await link(/^They starred macro at 83 ?\. It has 7,272/)).toBe("/finds?user=armanckeser");
  expect(await link(/^2026 made them a Collector/)).toBe("/wrapped/armanckeser");
  expect(asked.filter((address) => /api\.github\.com|\/api\/(run|wrapped)/.test(address))).toEqual([]);
}, 60_000);
