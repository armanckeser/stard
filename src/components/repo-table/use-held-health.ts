import { useMemo, useState } from "react";
import type { Repo } from "@/lib/collections";
import { HEALTH, type Field } from "./fields";
import { filterRepos, type ViewState } from "./view";

const snapshot = (repos: Repo[]) => new Map(repos.map((repo) => [repo.id, repo.health_score]));

/**
 * Scores keep arriving while someone reads. When the view is sorted, filtered or grouped by health, the rows keep
 * the places they had until that person asks for the new order or changes the view.
 */
export function useHeldHealth(repos: Repo[], fields: Field[], state: ViewState) {
  const usesHealth = state.sort.field === HEALTH || state.group === HEALTH || HEALTH in state.filters;
  const view = JSON.stringify([state.sort, state.group, state.filters, state.archived, state.search]);
  const [held, setHeld] = useState(() => ({ view, scores: snapshot(repos) }));

  if (held.view !== view) {
    setHeld({ view, scores: snapshot(repos) });
  } else if (usesHealth && repos.some((repo) => !held.scores.has(repo.id))) {
    setHeld({ view, scores: new Map([...snapshot(repos), ...held.scores]) });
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
    const inView = new Set([...filterRepos(placed, fields, state), ...filterRepos(repos, fields, state)].map((repo) => repo.id));
    const waiting = [...changed].filter((id) => inView.has(id)).length;
    return { placed, waiting, release: () => setHeld({ view, scores: snapshot(repos) }) };
  }, [repos, fields, state, held, usesHealth, view]);
}
