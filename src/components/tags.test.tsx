// @vitest-environment happy-dom
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { repoCollection, repoTagCollection, tagCollection, type Repo } from "@/lib/collections";
import { captureLocalLayer, planLocalFill } from "@/lib/local-layer";
import { addTags } from "@/lib/tags";
import { RepoBulkActions } from "./repo-table/bulk-actions";
import { RepoTable } from "./repo-table/repo-table";
import { RepoTags } from "./tag-input";

// Tags as people use them, over the demo's in-memory tables. The other builds run the same code and store elsewhere.
vi.mock("@/lib/mode", () => ({ APP_MODE: "demo" }));
vi.mock("@/lib/demo-seed", () => ({ DRAWN_AT: 0, demoSeed: () => ({}) }));

const repo = (name: string, githubId: number) => ({
  id: name, github_id: githubId, full_name: `greendale/${name}`, description: null, url: `https://github.com/greendale/${name}`, language: null, stars: githubId, forks: 0,
  topics: null, notes: null, starred_at: null, pushed_at: null, usefulness_rating: null, health_score: null, is_archived: false,
}) as Repo;
const REPOS = [repo("db", 3), repo("shell", 2), repo("game", 1)];

const tagsOf = (repoId: string) => repoTagCollection.toArray
  .filter((repoTag) => repoTag.repo_id === repoId)
  .map((repoTag) => tagCollection.get(repoTag.tag_id)!.name)
  .sort();
const box = () => screen.getByRole("combobox", { name: "Add a tag" });

async function type(text: string) {
  await act(async () => {
    fireEvent.focus(box());
    fireEvent.change(box(), { target: { value: text } });
  });
}
const press = (key: string) => act(async () => { fireEvent.keyDown(box(), { key }); });

function Table({ params: start = {} }: { params?: Record<string, unknown> }) {
  const [params, setParams] = useState(start);
  return (
    <RepoTable repos={REPOS} params={params} onParamsChange={setParams} onOpen={() => {}} renderActions={() => null}
      renderBulkActions={(selected, clear) => <RepoBulkActions selectedRepos={selected} lists={[]} listItems={[]} clearSelection={clear} />} />
  );
}
const shown = () => screen.queryAllByRole("link").map((link) => link.textContent!.replace("greendale/", ""));

beforeEach(async () => {
  localStorage.clear();
  Element.prototype.scrollIntoView = () => {};
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.startsWith("(min-width"), addEventListener: () => {}, removeEventListener: () => {} }));
  await Promise.all([repoCollection.preload(), tagCollection.preload(), repoTagCollection.preload()]);
  repoCollection.insert(REPOS);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  for (const collection of [repoTagCollection, tagCollection, repoCollection]) {
    const keys = [...collection.keys()];
    if (keys.length > 0) collection.delete(keys);
  }
});

describe("a repo's tags", () => {
  it("adds what was typed on Enter, and takes a tag off with its button", async () => {
    render(<RepoTags repo={REPOS[0]} />);

    await type("#postgres, try later");
    await press("Enter");
    expect(tagsOf("db")).toEqual(["postgres", "try later"]);

    fireEvent.click(await screen.findByRole("button", { name: "Remove tag postgres" }));
    expect(tagsOf("db")).toEqual(["try later"]);
    await waitFor(() => expect(screen.queryByText("postgres")).toBeNull());
  });

  it("adds the typed word, not a longer tag that contains it, and offers that tag below", async () => {
    await addTags("client", [REPOS[1]]);
    render(<RepoTags repo={REPOS[0]} />);

    await type("cli");
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(['Add "cli"', "client"]);
    await press("Enter");
    expect(tagsOf("db")).toEqual(["cli"]);

    await type("cli");
    await press("ArrowDown");
    await press("Enter");
    expect(tagsOf("db")).toEqual(["cli", "client"]);
  });

  it("reuses a tag typed with other capitals, and never tags a repo twice", async () => {
    await addTags("Postgres", [REPOS[0]]);
    await addTags("postgres, POSTGRES", [REPOS[0], REPOS[1]]);

    expect(tagCollection.toArray.map((tag) => tag.name)).toEqual(["Postgres"]);
    expect([tagsOf("db"), tagsOf("shell")]).toEqual([["Postgres"], ["Postgres"]]);
  });
});

describe("tags in the table", () => {
  it("shows a Tags column once a repo has a tag, and finds repos by tag in the filter and the search", async () => {
    render(<Table />);
    expect(screen.queryByRole("columnheader", { name: /Tags/ })).toBeNull();

    await act(async () => { await addTags("postgres", [REPOS[0]]); });
    expect(await screen.findByRole("columnheader", { name: /Tags/ })).toBeTruthy();
    expect(screen.getByText("postgres")).toBeTruthy();

    cleanup();
    render(<Table params={{ tags: `+${tagCollection.toArray[0].id}` }} />);
    expect(shown()).toEqual(["db"]);

    cleanup();
    render(<Table params={{ tags: "+none" }} />);
    expect(shown()).toEqual(["shell", "game"]);

    cleanup();
    render(<Table params={{ search: "postg" }} />);
    expect(shown()).toEqual(["db"]);
  });

  it("tags every selected repo at once", async () => {
    render(<Table />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Select greendale/db" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select greendale/game" }));
    fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));
    await screen.findByRole("combobox");

    await type("weekend");
    await press("Enter");

    expect([tagsOf("db"), tagsOf("shell"), tagsOf("game")]).toEqual([["weekend"], [], ["weekend"]]);
    expect(within(screen.getByRole("grid")).getAllByText("weekend")).toHaveLength(2);
    await waitFor(() => expect(screen.queryByRole("combobox")).toBeNull());
  });
});

it("a backup brings tags back to repos that were unstarred and starred again", async () => {
  await addTags("postgres, try later", [REPOS[0]]);
  await addTags("try later", [REPOS[1]]);
  const layer = JSON.parse(JSON.stringify(captureLocalLayer({ repos: REPOS, tags: tagCollection.toArray, repo_tags: repoTagCollection.toArray })));
  repoTagCollection.delete([...repoTagCollection.keys()]);
  tagCollection.delete([...tagCollection.keys()]);

  const again = REPOS.map((one) => ({ ...one, id: `new-${one.id}` }));
  const fill = planLocalFill(layer, { repos: again, tags: [], repo_tags: [] }, () => crypto.randomUUID());
  tagCollection.insert(fill.tags);
  repoTagCollection.insert(fill.repo_tags);

  expect([tagsOf("new-db"), tagsOf("new-shell"), tagsOf("new-game")]).toEqual([["postgres", "try later"], ["try later"], []]);
});
