// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { routeTree } from "./routeTree.gen";

// The Wrapped pages, with the Worker faked at the network. Regressions guarded: a friend's year told
// as the reader's own, a share link or README snippet that opens on nobody, a slide offered that the
// Worker won't draw, and a copy of Stard run at home sending its owner's name out before they ask.

const build = vi.hoisted(() => ({ demo: true }));
vi.mock("@/lib/mode", () => ({ get APP_MODE() { return build.demo ? "demo" : "local"; } }));
vi.mock("@/lib/demo", () => ({ get DEMO() { return build.demo; }, demoSnapshotUser: "site-owner" }));

const YEAR = {
  login: "abed",
  stats: { year: 2026, count: 160, capped: false, soFar: true, months: [], busiest: 3, languages: [{ name: "TypeScript", color: null, count: 45 }], earlyFind: null, alive: 149, starType: { klass: "archivist", fact: "" } },
  slides: ["type", "taste", "card"],
  stories: ["8,300 people starred greendale/paintball after you."],
};
const PAGE = "https://stard.armanckeser.com/wrapped/abed";
let reply: () => Response;
let asked: string[];

beforeEach(() => {
  build.demo = true;
  localStorage.clear();
  asked = [];
  reply = () => Response.json(YEAR);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("fetch", async (input: string) => {
    asked.push(String(input));
    if (String(input).includes("/api/wrapped/stats?user=abed")) return reply();
    if (String(input).includes("/api/card/wrapped/")) return new Response("a picture", { headers: { "Content-Type": "image/png" } });
    return Response.json({}, { status: 404 });
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function open(address: string) {
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [address] }) });
  await act(async () => { await router.load(); render(<RouterProvider router={router} />, { container: document }); });
  return router;
}
const heading = (name: string | RegExp) => screen.findByRole("heading", { level: 1, name }, { timeout: 30_000 });
const link = (name: string | RegExp) => screen.getByRole("link", { name }).getAttribute("href");

it("tells someone else's year by name, inside the app, and leads the reader to their own", async () => {
  await open("/wrapped/abed");
  await heading("2026 made abed an Archivist");
  expect(screen.getByText("160 repos, mostly TypeScript, peak in April.")).toBeTruthy();
  expect(screen.getByText("8,300 people starred greendale/paintball after abed.")).toBeTruthy();
  expect(screen.getAllByRole("navigation", { name: "Insights" }).length).toBeGreaterThan(0);
  expect(screen.getByRole("heading", { name: "Make yours" })).toBeTruthy();
  expect(link(/^Sort these 160 stars into Lists/)).toBe("/organize?user=abed");
}, 60_000);

it("speaks to the visitor about their own, and posts it as theirs", async () => {
  localStorage.setItem("stard.hub.login", "abed");
  const router = await open("/wrapped");
  await heading("2026 made you an Archivist");
  expect(router.state.location.pathname).toBe("/wrapped/abed");
  expect(screen.getByText("8,300 people starred greendale/paintball after you.")).toBeTruthy();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Share link" })); });
  const post = new URL((await screen.findByRole("menuitem", { name: "X" }) as HTMLAnchorElement).href).searchParams;
  expect(post.get("text")).toBe("My 2026 in GitHub stars: 160 repos, mostly TypeScript, peak in April. Yours:");
  expect(post.get("url")).toBe(PAGE);
}, 60_000);

it("copies a README card that shows the year and opens it", async () => {
  const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  await open("/wrapped/abed");
  await heading(/abed/);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Copy for README" })); });
  expect(writeText.mock.calls).toEqual([[`[![2026 in stars](https://stard.armanckeser.com/api/card/wrapped/poster.png?user=abed)](${PAGE})`]]);
}, 60_000);

it("shows only the slides there are, the first one at once and the rest when they come near", async () => {
  await open("/wrapped/abed");
  await heading(/abed/);
  const slides = screen.getAllByRole("img", { name: /slide \d/ }) as HTMLImageElement[];
  expect(slides.map((slide) => slide.src)).toEqual(["type", "taste", "card"].map((slide) => `https://stard.armanckeser.com/api/card/wrapped/${slide}.png?user=abed`));
  expect(slides.map((slide) => slide.getAttribute("loading"))).toEqual([null, "lazy", "lazy"]);
  expect(slides[0].getAttribute("fetchpriority")).toBe("high");
}, 60_000);

it("moves by arrow key to the game card, which opens the game as the class the year leans toward", async () => {
  // happy-dom lays nothing out: each slide is given its place, and scrolling is made to land at once.
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) { return this.parentElement ? [...this.parentElement.children].indexOf(this) * 300 : 0; });
  vi.spyOn(Element.prototype, "scrollTo").mockImplementation(function (this: Element, to?: ScrollToOptions | number) { this.scrollLeft = (to as ScrollToOptions).left!; fireEvent.scroll(this); });
  await open("/wrapped/abed");
  await heading(/abed/);
  const deck = screen.getByRole("region", { name: "Slides" });
  expect(within(deck).queryByRole("link")).toBeNull();
  const strip = within(deck).getByRole("list");
  fireEvent.keyDown(strip, { key: "ArrowRight" });
  expect(within(deck).getByRole("button", { name: "Taste" }).getAttribute("aria-current")).toBe("true");
  fireEvent.keyDown(strip, { key: "End" });
  expect(within(deck).getByRole("link", { name: "Play abed's card" }).getAttribute("href")).toBe("/run?me=abed&class=archivist");
  fireEvent.keyDown(strip, { key: "ArrowRight" });
  expect(within(deck).getByRole("button", { name: "Game card" }).getAttribute("aria-current")).toBe("true");
}, 60_000);

it("shares the slide in front as a picture from a phone", async () => {
  const shared: ShareData[] = [];
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
  Object.assign(navigator, { share: async (data: ShareData) => void shared.push(data), canShare: () => true });
  try {
    await open("/wrapped/abed");
    await heading(/abed/);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Share" })); });
    await vi.waitFor(() => expect(shared).toHaveLength(1));
    expect(shared[0].files?.map((file) => [file.name, file.type])).toEqual([["stard-abed-1-type.png", "image/png"]]);
    expect(shared[0].text).toContain(PAGE);
  } finally {
    Reflect.deleteProperty(navigator, "share");
    Reflect.deleteProperty(navigator, "canShare");
  }
}, 60_000);

it("from your own copy, asks before a username leaves for the public site", async () => {
  build.demo = false;
  localStorage.setItem("stard.hub.login", "abed");
  await open("/wrapped");
  await heading("GitHub Wrapped 2026, for your stars");
  expect(asked.filter((address) => address.includes("abed"))).toEqual([]);
  expect(screen.queryByRole("img")).toBeNull();
  fireEvent.change(screen.getByLabelText("GitHub username"), { target: { value: "@abed" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "See my year" })); });
  await heading("2026 made you an Archivist");
}, 60_000);

it.each([
  [404, "No GitHub user called abed."],
  [403, "This account asked Stard not to read its stars."],
  [503, "GitHub is busy. Try again in a few minutes."],
  [502, "GitHub didn't answer. Try again in a minute."],
])("says what went wrong on a %i and asks for another name", async (status, message) => {
  reply = () => Response.json({ error: "x" }, { status });
  await open("/wrapped/abed");
  await heading(message);
  expect(screen.getByLabelText("GitHub username")).toBeTruthy();
}, 60_000);

it("says so for a name GitHub can't have, without asking the Worker", async () => {
  await open("/wrapped/not%20a%20name");
  await heading("That isn't a GitHub username.");
  expect(asked.filter((address) => address.includes("/api/wrapped/"))).toEqual([]);
}, 60_000);
