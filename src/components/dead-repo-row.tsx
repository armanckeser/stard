import { useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { searchSimilar } from "@/lib/github-extras";
import { freshnessOf } from "@/lib/freshness";
import { replacementsFor, type Replacement, type StarredRepo } from "@/lib/dead-stars";

const COUNT = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const SHOWN = 3;
// GitHub search finds hobby copies too; nobody should move to a repo with a dozen stars.
const MIN_STARS = 100;

type Found = { state: "idle" } | { state: "searching" } | { state: "done"; picks: Replacement[] } | { state: "failed"; message: string };

/** One dead repo and what to use now: hand-picked when known, otherwise found on GitHub when asked. */
export function DeadRepoRow({ repo }: { repo: StarredRepo }) {
  const known = replacementsFor(repo.full_name);
  const [found, setFound] = useState<Found>(known.length > 0 ? { state: "done", picks: known } : { state: "idle" });

  // On request only: a signed-out browser gets 10 searches a minute, and one lookup takes up to three.
  async function find() {
    setFound({ state: "searching" });
    try {
      const similar = await searchSimilar({ full_name: repo.full_name, description: repo.description, language: repo.language, topics: repo.topics?.join(",") ?? null, stars: repo.stargazers_count });
      const alive = similar.filter((r) => ["active", "aging"].includes(freshnessOf(r.pushed_at)) && r.stars >= MIN_STARS);
      setFound({ state: "done", picks: alive.slice(0, SHOWN).map((r) => ({ name: r.full_name, stars: r.stars, description: r.description })) });
    } catch (error) {
      setFound({ state: "failed", message: error instanceof Error ? error.message : "The search failed." });
    }
  }

  return (
    <li className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-2 md:gap-6">
      <div className="min-w-0">
        <a href={repo.html_url} target="_blank" rel="noopener noreferrer" className={`break-words font-semibold hover:underline ${repo.archived ? "text-muted-foreground line-through decoration-destructive/70 decoration-2 hover:text-foreground" : ""}`}>
          {repo.full_name}
        </a>
        <p className="text-xs text-muted-foreground">
          {COUNT.format(repo.stargazers_count)} stars{repo.pushed_at && ` · last push ${repo.pushed_at.slice(0, 4)}`}
        </p>
        {repo.description && <p className="mt-1 line-clamp-2 break-words text-sm text-muted-foreground">{repo.description}</p>}
      </div>
      <div className="min-w-0 self-center" aria-live="polite">
        {(found.state === "idle" || found.state === "failed") && (
          <Button variant="outline" size="sm" onClick={() => void find()} aria-label={`Find a replacement for ${repo.full_name}`}>
            <Search className="mr-1 size-3.5" /> Find a replacement
          </Button>
        )}
        {found.state === "failed" && <p className="mt-2 text-sm text-destructive">{found.message}</p>}
        {found.state === "searching" && <p className="text-sm text-muted-foreground">Searching GitHub…</p>}
        {found.state === "done" && found.picks.length === 0 && <p className="text-sm text-muted-foreground">No close match on GitHub.</p>}
        {found.state === "done" && found.picks.length > 0 && known.length === 0 && <p className="mb-1 text-xs text-muted-foreground">Closest on GitHub search</p>}
        {found.state === "done" && found.picks.length > 0 && (
          <ul className="space-y-2">
            {found.picks.map((pick) => (
              <li key={pick.name} className="hub-in flex min-w-0 gap-2">
                <ArrowRight className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
                <div className="min-w-0">
                  <a href={`https://github.com/${pick.name}`} target="_blank" rel="noopener noreferrer" className="break-words font-semibold underline-offset-4 hover:underline">{pick.name}</a>
                  <span className="ml-2 whitespace-nowrap text-xs text-muted-foreground">{COUNT.format(pick.stars)} stars</span>
                  {pick.description && <p className="line-clamp-1 text-sm text-muted-foreground">{pick.description}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}
