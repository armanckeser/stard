import { createContext, useContext } from "react";
import type { Repo } from "@/lib/collections";
import { useScoringHealth } from "@/lib/score-health";
import type { Field } from "./fields";
import type { Filter, ViewState } from "./view";

interface RepoTableContext {
  repos: Repo[];
  fields: Field[];
  state: ViewState;
  /** Any change but a page turn goes back to the first page. */
  change: (patch: Partial<ViewState>) => void;
}

export const TableContext = createContext<RepoTableContext | null>(null);

export function useTable() {
  const context = useContext(TableContext)!;
  const setFilter = (field: string, filter: Filter | null) => {
    const filters = { ...context.state.filters };
    if (filter) filters[field] = filter;
    else delete filters[field];
    context.change({ filters });
  };
  return { ...context, setFilter };
}

/** Nothing has a score and none is on the way, so sorting, filtering or grouping by health would do nothing. */
export function useNoHealthScores(): boolean {
  const { repos } = useTable();
  const scoring = useScoringHealth();
  return !scoring && repos.length > 0 && repos.every((repo) => repo.health_score === null);
}
