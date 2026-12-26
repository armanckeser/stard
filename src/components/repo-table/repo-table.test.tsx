// @vitest-environment happy-dom
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Repo } from "@/lib/collections";
import { scoreHealth } from "@/lib/score-health";
import { RepoTable } from "./repo-table";

const server = vi.hoisted(() => ({ finishScoring: () => {} }));
vi.mock("@/lib/api", () => ({ apiRefreshHealth: () => new Promise((resolve) => { server.finishScoring = () => resolve({ scored: 0, total: 0 }); }) }));
vi.mock("@/lib/local-sync", () => ({}));
vi.mock("@/lib/tags", () => { const none = { tags: [], tagIdsByRepo: new Map() }; return { useTags: () => none }; });

const repo = (name: string, facts: Partial<Repo> = {}) => ({
  id: name, full_name: name, description: null, url: `https://github.com/acme/${name}`, language: null, stars: 0, forks: 0, topics: null, notes: null,
  starred_at: null, pushed_at: null, usefulness_rating: null, health_score: null, is_archived: false, ...facts,
}) as Repo;

function Table({ repos, params: start = {} }: { repos: Repo[]; params?: Record<string, unknown> }) {
  const [params, setParams] = useState(start);
  return <RepoTable repos={repos} params={params} onParamsChange={setParams} onOpen={() => {}} renderActions={() => null} renderBulkActions={() => null} />;
}

const shown = () => screen.getAllByRole("link").map((link) => link.textContent);
const header = (name: string) => screen.getByRole("columnheader", { name: new RegExp(name) });

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.startsWith("(min-width"), addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the stars table", () => {
  it("sorts by a header's first press and flips on the next", () => {
    render(<Table repos={[repo("a", { health_score: 2, stars: 9 }), repo("b", { health_score: 8, stars: 1 })]} />);
    fireEvent.click(within(header("Health")).getByText("Health"));
    expect(shown()).toEqual(["b", "a"]);
    expect(header("Health").getAttribute("aria-sort")).toBe("descending");
    fireEvent.click(within(header("Health")).getByText("Health"));
    expect(shown()).toEqual(["a", "b"]);
  });

  it("keeps every ticked language when one is ticked or unticked", async () => {
    // Regression guarded: with two languages included, pressing the second again turned
    // the whole filter into "exclude the second" and dropped the first.
    const repos = [repo("py", { language: "Python" }), repo("go", { language: "Go" }), repo("rs", { language: "Rust" })];
    render(<Table repos={repos} />);
    fireEvent.click(screen.getByRole("button", { name: "Language options" }));
    const tick = async (name: string) => {
      const box = await screen.findByRole("checkbox", { name: new RegExp(name) });
      await act(async () => { fireEvent.click(box); });
    };
    await tick("Python");
    await tick("Go");
    expect(shown()).toEqual(["py", "go"]);
    await tick("Go");
    expect(shown()).toEqual(["py"]);
  });

  it("holds the rows still while scores arrive, until asked for the new order", () => {
    const before = [repo("a", { health_score: 5, stars: 2 }), repo("b", { stars: 1 })];
    const { rerender } = render(<Table repos={before} params={{ sort: "health_score-high" }} />);
    rerender(<Table repos={[before[0], { ...before[1], health_score: 9 }]} />);
    expect(shown()).toEqual(["a", "b"]);
    expect(screen.getByText("9.0")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Update order, 1 new score" }));
    expect(shown()).toEqual(["b", "a"]);
    expect(screen.queryByRole("button", { name: /Update order/ })).toBeNull();
  });

  it("offers a new order only for scores that this view shows", () => {
    const before = [repo("cli", { health_score: 5 }), repo("other")];
    const { rerender } = render(<Table repos={before} params={{ sort: "health_score-high", search: "cli" }} />);
    rerender(<Table repos={[before[0], { ...before[1], health_score: 9 }]} />);
    expect(screen.queryByRole("button", { name: /Update order/ })).toBeNull();
  });

  it("opens a repo on a phone although a ticked repo is filtered out of view", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
    const onOpen = vi.fn();
    const repos = [repo("cli"), repo("other")];
    const props = { repos, onParamsChange: () => {}, onOpen, renderActions: () => null, renderBulkActions: () => null };
    const { rerender } = render(<RepoTable {...props} params={{}} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /other/ }));
    rerender(<RepoTable {...props} params={{ search: "cli" }} />);
    fireEvent.click(screen.getByRole("row"));
    expect(onOpen).toHaveBeenCalledWith(repos[0]);
  });

  it("says so when there are no repos at all", () => {
    render(<Table repos={[]} />);
    expect(screen.getByText("No repos here yet.")).toBeTruthy();
  });

  it("clears the filters that match nothing and keeps the sort someone chose", async () => {
    render(<Table repos={[repo("a", { language: "Go", stars: 1 }), repo("b", { language: "Go", stars: 2 })]} params={{ sort: "stars-low", language: "+Rust" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(shown()).toEqual(["a", "b"]);
  });

  it("shows the archived repos when nothing else is in the way", () => {
    render(<Table repos={[repo("old", { is_archived: true })]} />);
    fireEvent.click(screen.getByRole("button", { name: "Show archived repos" }));
    expect(shown()).toEqual(["old"]);
  });

  it("says once how far scoring is, and marks each waiting cell without a spinner", async () => {
    render(<Table repos={[repo("a", { health_score: 5 }), repo("b"), repo("c")]} />);
    expect(screen.queryByText(/Scoring health/)).toBeNull();
    let scoring!: Promise<unknown>;
    act(() => { scoring = scoreHealth("missing"); });
    expect(screen.getByText("Scoring health, 1 of 3")).toBeTruthy();
    expect(screen.getAllByRole("img", { name: "Waiting for a score" })).toHaveLength(2);
    await act(async () => { server.finishScoring(); await scoring; });
    expect(screen.queryByText(/Scoring health/)).toBeNull();
  });

  it("offers to score instead of sorting by a column of blanks", async () => {
    render(<Table repos={[repo("a"), repo("b")]} />);
    fireEvent.click(screen.getByRole("button", { name: "Health options" }));
    expect(await screen.findByRole("button", { name: "Score 2 repos" })).toBeTruthy();
  });

  const manyScored = Array.from({ length: 60 }, (_, index) => repo(`r${index}`, { health_score: index % 2 ? 9 : 1 }));
  const openGroups = () => screen.queryAllByRole("button", { expanded: true }).map((button) => button.textContent);

  it("opens grouped by health, and stays flat once the grouping is removed", () => {
    render(<Table repos={manyScored} />);
    expect(openGroups()).toEqual(["Healthy7 and up, 30 repos", "Poorunder 4, 30 repos"]);
    expect(shown()).toHaveLength(10);
    fireEvent.click(screen.getByRole("button", { name: "Remove: Grouped by health" }));
    expect(openGroups()).toEqual([]);
    expect(shown()).toHaveLength(60);
  });

  it("draws more rows as the end comes near, and starts over when the view changes", () => {
    let nearEnd = () => {};
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) { nearEnd = () => callback([{ isIntersecting: true }]); }
      observe() {}
      disconnect() {}
    });
    render(<Table repos={Array.from({ length: 130 }, (_, index) => repo(`r${index}`))} />);
    expect(shown()).toHaveLength(60);
    act(() => nearEnd());
    expect(shown()).toHaveLength(120);
    act(() => nearEnd());
    expect(shown()).toHaveLength(130);
    fireEvent.click(within(header("Stars")).getByText("Stars"));
    expect(shown()).toHaveLength(60);
  });

  it("redraws only the row that was ticked", () => {
    const renderActions = vi.fn(() => null);
    const repos = [repo("a"), repo("b"), repo("c")];
    render(<RepoTable repos={repos} params={{}} onParamsChange={() => {}} onOpen={() => {}} renderActions={renderActions} renderBulkActions={() => null} />);
    renderActions.mockClear();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select b" }));
    expect(renderActions).toHaveBeenCalledTimes(1);
  });

  it("shows every repo of a short view in its groups", () => {
    render(<Table repos={manyScored.slice(0, 28)} />);
    expect(shown()).toHaveLength(28);
  });

  it("opens flat without scores, and doesn't regroup the rows when the first scores arrive", () => {
    const unscored = [repo("a", { stars: 2 }), repo("b", { stars: 1 })];
    const { rerender } = render(<Table repos={unscored} />);
    expect(openGroups()).toEqual([]);
    rerender(<Table repos={unscored.map((one) => ({ ...one, health_score: 9 }))} />);
    expect(openGroups()).toEqual([]);
  });

  it("groups by health with colored headings and folds a group", () => {
    render(<Table repos={[repo("good", { health_score: 9 }), repo("bad", { health_score: 1 }), repo("new")]} params={{ group: "health" }} />);
    const headings = screen.getAllByRole("button", { expanded: true }).map((button) => button.textContent);
    expect(headings).toEqual(["Healthy7 and up, 1 repo", "Poorunder 4, 1 repo", "Not scored yet1 repo"]);
    fireEvent.click(screen.getByRole("button", { name: /^Healthy/ }));
    expect(shown()).toEqual(["bad", "new"]);
  });
});
