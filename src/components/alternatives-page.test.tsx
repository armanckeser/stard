// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { afterEach, expect, it, vi } from "vitest";
import { routeTree } from "../routeTree.gen";

// An alternatives page opened inside the app. Regression guarded: its table's headings doing nothing,
// since the script that sorted them came with the old page and never runs here.

vi.mock("@/lib/mode", () => ({ APP_MODE: "demo" }));
vi.mock("@/lib/demo", () => ({ DEMO: true, demoSnapshotUser: "site-owner" }));

const row = (name: string, stars: string) => `<tr><td data-v="1">1</td><th scope="row" data-v="${name}">${name}</th><td data-v="${stars}">${stars}</td></tr>`;
const PAGE = `<!doctype html><title>Alternatives</title><div data-content=""><h1>Greendale alternatives</h1><table data-sort>
  <thead><tr><th><button data-col="0" data-dir="asc">#</button></th><th><button data-col="1">Repo</button></th><th><button data-col="2">Stars</button></th></tr></thead>
  <tbody>${row("city-college", "900")}${row("greendale", "12000")}${row("air-conditioning", "70")}</tbody></table></div>`;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("sorts its table by the heading pressed, numbers as numbers, and back on a second press", async () => {
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal("fetch", async () => new Response(PAGE, { headers: { "Content-Type": "text/html" } }));
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ["/alternatives/greendale/"] }) });
  await act(async () => { await router.load(); render(<RouterProvider router={router} />, { container: document }); });
  const main = within(screen.getByRole("main"));
  const names = () => main.getAllByRole("rowheader").map((cell) => cell.textContent);
  const press = (name: string) => fireEvent.click(main.getByRole("button", { name }));

  press("Stars");
  expect(names()).toEqual(["greendale", "city-college", "air-conditioning"]);
  press("Stars");
  expect(names()).toEqual(["air-conditioning", "city-college", "greendale"]);
  press("Repo");
  expect(names()).toEqual(["air-conditioning", "city-college", "greendale"]);
  expect(main.getByRole("columnheader", { name: "Repo" }).getAttribute("aria-sort")).toBe("ascending");
  expect(main.getByRole("columnheader", { name: "Stars" }).getAttribute("aria-sort")).toBeNull();
}, 30_000);
