import { useMemo, useState } from "react";
import { filterRows, type View, type ViewState } from "@armanckeser/dataview";
import type { Repo } from "@/lib/collections";
import { HEALTH } from "./fields";

const snapshot = (repos: Repo[]) => new Map(repos.map((repo) => [repo.id, repo.health_score]));

/**
 * Scores keep arriving while someone reads. When the view is sorted, filtered or grouped by health, the rows keep
 * the places they had until that person asks for the new order or changes the view.
 */
/** `archived` is the app's own part of the view: which archived repos show. */
export function useHeldHealth(repos: Repo[], view: View<Repo>, state: ViewState, archived: string) {
  const usesHealth = state.sort?.field === HEALTH || state.group === HEALTH || HEALTH in state.filters;
  const key = JSON.stringify([state.sort, state.group, state.filters, state.search, archived]);
  const [held, setHeld] = useState(() => ({ key, scores: snapshot(repos) }));

  if (held.key !== key) {
    setHeld({ key, scores: snapshot(repos) });
  } else if (usesHealth && repos.some((repo) => !held.scores.has(repo.id))) {
    setHeld({ key, scores: new Map([...snapshot(repos), ...held.scores]) });
  }

  return useMemo(() => {
    if (!usesHealth) return { placed: repos, waiting: 0, release: () => {} };
    const changed = new Set<string>();
    const placed = repos.map((repo) => {
      const score = held.scores.get(repo.id);
      if (score === undefined || score === repo.health_score) return repo;
      changed.add(repo.id);
      return { ...repo, health_score: score };
    });
    // A score for a repo this view leaves out changes nothing on screen.
    const inView = new Set([...filterRows(view, placed, state), ...filterRows(view, repos, state)].map((repo) => repo.id));
    const waiting = [...changed].filter((id) => inView.has(id)).length;
    return { placed, waiting, release: () => setHeld({ key, scores: snapshot(repos) }) };
  }, [repos, view, state, held, usesHealth, key]);
}
