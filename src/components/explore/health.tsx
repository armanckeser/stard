import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { StarsLink } from "@/components/explore/stars-link";
import { Button } from "@/components/ui/button";
import type { Repo } from "@/lib/collections";
import { starsLink } from "@/lib/freshness";
import { healthReport } from "@/lib/health-report";
import { scoreHealth } from "@/lib/score-health";

const NUMBER = new Intl.NumberFormat("en-US");

/** What the health scores say together. Only a copy with a GitHub token scores repos, so the public demo never shows this. */
export function Health({ repos }: { repos: Repo[] }) {
  const report = useMemo(() => healthReport(repos), [repos]);
  const [status, setStatus] = useState<{ text: string; running: boolean }>({ text: "", running: false });
  if (!report) return null;

  async function refresh() {
    setStatus({ text: "Scoring repos...", running: true });
    try {
      const { scored, total } = await scoreHealth("all", (progress) => setStatus({ text: `Scoring ${progress.scored}/${progress.total}...`, running: true }));
      setStatus({ text: `Scored ${scored}/${total} repos.`, running: false });
    } catch (error) {
      setStatus({ text: `Error: ${error instanceof Error ? error.message : "Unknown"}`, running: false });
    }
  }

  const { scored, average, bands, areas } = report;
  const count = (id: string) => bands.find((band) => band.id === id)?.count ?? 0;
  const [best, worst] = [areas[0], areas[areas.length - 1]];
  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        <h2 className="font-display text-2xl font-bold sm:text-3xl">Your stars score {average.toFixed(1)} of 10 for health</h2>
        <div className="flex items-center gap-3">
          <span role="status" className="text-xs text-muted-foreground">{status.text}</span>
          <Button variant="outline" size="sm" onClick={() => void refresh()} disabled={status.running}>
            <RefreshCw className={`mr-2 size-3.5 ${status.running ? "motion-safe:animate-spin" : ""}`} />
            {status.running ? "Scoring..." : "Refresh Health"}
          </Button>
        </div>
      </div>
      <p className="mt-1.5 max-w-3xl text-muted-foreground text-pretty">
        {best && worst && best.value > worst.value && `They do best on ${best.label.toLowerCase()} and worst on ${worst.label.toLowerCase()}. `}
        Of the {NUMBER.format(scored)} with a score, {NUMBER.format(count("healthy"))} {count("healthy") === 1 ? "is" : "are"} healthy{count("poor") > 0 && <> and <StarsLink search={starsLink({ healthMax: "3.9" })}>{NUMBER.format(count("poor"))}</StarsLink> {count("poor") === 1 ? "scores" : "score"} under 4</>}.
      </p>
      {areas.length > 0 && (
        <ol className="mt-5 max-w-2xl space-y-2.5 text-sm">
          {areas.map(({ label, value }) => (
            <li key={label} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3">
              <span>{label}</span>
              <span aria-hidden="true" className="h-2.5 rounded-sm bg-muted"><span className="block h-full rounded-sm bg-primary" style={{ width: `${value * 10}%` }} /></span>
              <span className="text-right font-medium tabular-nums">{value.toFixed(1)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
