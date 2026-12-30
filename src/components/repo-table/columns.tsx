import type { ReactNode } from "react";
import { type Field, momentOf, valuesOf } from "@armanckeser/dataview";
import { Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Repo } from "@/lib/collections";
import { DRAWN_AT } from "@/lib/demo-seed";
import { useOnceLive } from "@/lib/drawn";
import { healthBand } from "@/lib/health-band";
import { useScoringHealth } from "@/lib/score-health";
import { cn } from "@/lib/utils";
import { topicsOf } from "@/lib/topics";

const HEALTHY = "healthy";

/** Only a score that needs a look gets a color: with one on every row, none would stand out. */
export function HealthScore({ score }: { score: number | null }) {
  const scoring = useScoringHealth();
  if (score === null) {
    return scoring
      ? <span role="img" aria-label="Waiting for a score" className="inline-block h-2 w-6 rounded-full bg-muted" />
      : <span title="No score" className="text-muted-foreground">–</span>;
  }
  const band = healthBand(score);
  return (
    <span title={band.label} className="inline-flex items-center gap-1.5 tabular-nums">
      {band.id !== HEALTHY && <span className={cn("size-2 rounded-full", band.color)} />}
      {score.toFixed(1)}
    </span>
  );
}

function RelativeDate({ moment }: { moment: number | null }) {
  const now = useOnceLive(Date.now(), DRAWN_AT);
  if (moment === null) return null;
  const days = Math.floor((now - moment) / 86400000);
  if (days < 1) return "today";
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

function RepoName({ repo, onOpen }: { repo: Repo; onOpen: (repo: Repo) => void }) {
  return (
    <div className="relative min-w-0">
      <div className="flex items-center gap-2">
        <a href={repo.url} target="_blank" rel="noopener noreferrer" title={repo.full_name} className="truncate font-medium hover:underline">
          {repo.full_name}
        </a>
        {repo.is_archived && <Badge variant="secondary">Archived</Badge>}
      </div>
      {repo.description && <p dir="auto" title={repo.description} className="truncate text-xs text-muted-foreground">{repo.description}</p>}
      <button
        type="button"
        onClick={() => onOpen(repo)}
        aria-label={`Open ${repo.full_name}`}
        className="absolute top-1/2 right-0 h-7 -translate-y-1/2 rounded-md border bg-popover px-2.5 text-xs font-medium opacity-0 shadow-sm outline-none group-hover/row:opacity-100 hover:bg-muted focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:opacity-100"
      >
        Open
      </button>
    </div>
  );
}

function Several({ names }: { names: string[] }) {
  return (
    <span title={names.join(", ")} className="flex gap-1.5">
      <span className="truncate">{names[0]}</span>
      {names.length > 1 && <span className="text-muted-foreground">+{names.length - 1}</span>}
    </span>
  );
}

const quiet = (content: ReactNode) => <span className="text-muted-foreground">{content}</span>;

export function RepoCell({ field, repo, onOpen }: { field: Field<Repo>; repo: Repo; onOpen: (repo: Repo) => void }) {
  switch (field.id) {
    case "full_name": return <RepoName repo={repo} onOpen={onOpen} />;
    case "health_score": return <HealthScore score={repo.health_score} />;
    case "topics": return <Several names={topicsOf(repo)} />;
    case "usefulness_rating":
      return repo.usefulness_rating
        ? <span className="inline-flex items-center gap-1">{repo.usefulness_rating}<Star className="size-3 fill-primary text-primary" /></span>
        : null;
  }
  if (field.kind === "date") return quiet(<RelativeDate moment={momentOf(field.get(repo))} />);
  if (field.kind === "option") {
    const names = valuesOf(field, repo).map((value) => field.nameOf?.(value) ?? value);
    // Someone's own short words: as many as fit say more than the first and a count.
    return field.id === "tags" ? names.join(", ") : <Several names={names} />;
  }
  if (field.kind === "number") return field.get(repo)?.toLocaleString("en-US");
  return field.get(repo);
}
