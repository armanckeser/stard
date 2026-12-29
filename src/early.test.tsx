// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { routeTree } from "./routeTree.gen";

// The Early finds page on the public demo, with the Worker faked at the network.
// Regressions guarded: a shared link speaking to its reader as if the finds were theirs, a share
// link that opens on nobody, and a count that hides repos not read yet.

vi.mock("@/lib/mode", () => ({ APP_MODE: "demo" }));
vi.mock("@/lib/demo", () => ({ DEMO: true, demoSnapshotUser: "site-owner" }));

const find = (fullName: string, then: number, now: number) => ({ fullName, at: 0, then, now, points: [[0, then], [30, now]] });
const FINDS = [find("greendale/paintball", 83, 8300), find("greendale/blanket-fort", 400, 1000), find("city/college", 900, 1000)];
let reply: () => Response;

beforeEach(() => {
  localStorage.clear();
  reply = () => Response.json({ login: "abed", year: 2026, finds: FINDS, unread: 0 });
  vi.stubGlobal("ResizeObserver", class { constructor(private told: (entries: unknown[]) => void) {} observe() { this.told([{ contentRect: { width: 900 } }]); } disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("fetch", async (input: string) => (String(input).includes("/api/wrapped/finds?user=abed") ? reply() : Response.json({}, { status: 404 })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function open(address: string) {
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [address] }) });
  await act(async () => { await router.load(); render(<RouterProvider router={router} />); });
}
const heading = (name: string | RegExp) => screen.findByRole("heading", { level: 1, name }, { timeout: 30_000 });

it("tells someone else's finds as theirs, and offers a post that opens on them", async () => {
  await open("/early?user=abed");
  await heading("abed was early to 2 of 3 repos");
  const post = new URL((screen.getByRole("link", { name: "Post on X" }) as HTMLAnchorElement).href).searchParams;
  expect(post.get("text")).toBe("abed was early to 2 of 3 young GitHub repos. paintball had 83 stars that day and has 8,300 now. How early are you?");
  expect(post.get("url")).toBe("https://stard.armanckeser.com/early?user=abed&ref=early");
  expect(within(screen.getByRole("link", { name: /paintball/ })).getByText("99.0%")).toBeTruthy();
  expect(screen.queryByText(/still being read/)).toBeNull();
}, 60_000);

it("tells the visitor their own finds after they type their name, and says when more are to come", async () => {
  reply = () => Response.json({ login: "abed", year: 2026, finds: FINDS, unread: 19 });
  await open("/early");
  await heading("What did you star before everyone else?");
  fireEvent.change(screen.getByLabelText("GitHub username"), { target: { value: "@abed" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Show me" })); });
  await heading("You were early to 2 of 3 repos");
  expect(screen.getByText(/19 more are still being read: look again tomorrow\./)).toBeTruthy();
}, 60_000);

it("keeps the visitor's own name when they look up someone else", async () => {
  localStorage.setItem("stard.hub.login", "abed");
  await open("/early");
  await heading("You were early to 2 of 3 repos");
  fireEvent.change(screen.getByLabelText("GitHub username"), { target: { value: "troy" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Show me" })); });
  await heading("No GitHub user called troy.");
  expect(localStorage.getItem("stard.hub.login")).toBe("abed");
}, 60_000);

it.each([
  [404, "No GitHub user called abed."],
  [403, "This account asked Stard not to read its stars."],
  [502, "GitHub didn't answer. Try again in a minute."],
])("says what went wrong on a %i and asks for another name", async (status, message) => {
  reply = () => Response.json({ error: "x" }, { status });
  await open("/early?user=abed");
  await heading(message);
  expect(screen.getByLabelText("GitHub username")).toBeTruthy();
}, 60_000);

it("says so when no young repo took off", async () => {
  reply = () => Response.json({ login: "abed", year: 2026, finds: [], unread: 0 });
  await open("/early?user=abed");
  await heading("abed starred no young repo that took off in 2026.");
}, 60_000);
