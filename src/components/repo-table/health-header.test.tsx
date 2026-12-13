// @vitest-environment happy-dom
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Repo } from "@/lib/collections";
import { FilterProvider, getDefaultViewState } from "@/components/views/data-table";
import { buildRepoRegistry } from "./registry";
import { createRepoColumns } from "./columns";

afterEach(cleanup);

function repo(overrides: Partial<Repo> = {}): Repo {
  return {
    id: "1",
    github_id: 1,
    node_id: "R_1",
    name: "r",
    full_name: "a/r",
    owner: "a",
    description: null,
    url: "https://github.com/a/r",
    homepage: null,
    language: "TypeScript",
    stars: 10,
    forks: 1,
    topics: "",
    starred_at: "2026-01-01T00:00:00Z",
    is_archived: false,
    pushed_at: "2026-06-01T00:00:00Z",
    created_at: "2025-01-01T00:00:00Z",
    imported_at: "2026-01-01T00:00:00Z",
    health_score: 8,
    health_data: null,
    health_refreshed_at: null,
    notes: null,
    usefulness_rating: null,
    ...overrides,
  } as Repo;
}

function renderHealthHeader(sort: string) {
  const items = [repo()];
  const { registry, sortDefinitions } = buildRepoRegistry(items);
  const onViewStateChange = vi.fn();
  const viewState = { ...getDefaultViewState<Repo, string>(registry, "stars-high", "none"), sort };

  const healthColumn = createRepoColumns().find(
    (column) => "accessorKey" in column && column.accessorKey === "health_score",
  );
  const Header = healthColumn?.header as () => React.ReactElement;

  render(
    <FilterProvider<Repo, string>
      items={items}
      registry={registry}
      sortDefinitions={sortDefinitions}
      defaultSort="stars-high"
      defaultGroupBy="none"
      viewState={viewState}
      onViewStateChange={onViewStateChange}
      searchFields={(item: Repo) => [item.full_name]}
    >
      <Header />
    </FilterProvider>,
  );

  return onViewStateChange;
}

describe("the Health column header", () => {
  test("is a button that sorts by health when no health sort is active", () => {
    const onChange = renderHealthHeader("stars-high");
    fireEvent.click(screen.getByRole("button", { name: "Sort by health" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toMatchObject({ sort: "health_score-high" });
  });

  test("flips between healthiest and unhealthiest", () => {
    const bestFirst = renderHealthHeader("health_score-high");
    fireEvent.click(screen.getByRole("button", { name: "Sort by health" }));
    expect(bestFirst.mock.calls[0][0]).toMatchObject({ sort: "health_score-low" });
  });

  test("keeps the rest of the view state when it sorts", () => {
    const onChange = renderHealthHeader("stars-high");
    fireEvent.click(screen.getByRole("button", { name: "Sort by health" }));
    expect(onChange.mock.calls[0][0]).toMatchObject({
      groupBy: "none",
      searchQuery: "",
      page: 0,
    });
  });
});
