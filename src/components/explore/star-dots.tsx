import { useMemo, useState } from "react";
import { DotPlot, type Dot } from "@/components/explore/dot-plot";
import { StarsLink } from "@/components/explore/stars-link";
import { Swatch } from "@/components/explore/swatch";
import { Button } from "@/components/ui/button";
import { useWidth } from "@/hooks/use-width";
import type { Repo } from "@/lib/collections";
import { stackStars } from "@/lib/star-stacks";
import { lifeWords, type Grouping, type Phrase, type View } from "@/lib/taste";

// Every star as one dot, a column a month. What a colour means is up to the switch, and pressing a
// colour's name leaves only its dots lit and says where those repos are in the stars table.

const NUMBER = new Intl.NumberFormat("en-US");
const MONTH = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const TALLEST = 320;
const AXIS = 24;

export const monthOf = (iso: string) => MONTH.format(new Date(iso));
export const starredWords = (repo: Repo) => (repo.starred_at ? `starred ${monthOf(repo.starred_at)}` : "starred some time ago");

export function Headline({ phrase, grouping }: { phrase: Phrase; grouping: Grouping }) {
  const colorOf = (id: string) => grouping.groups.find((group) => group.id === id)?.color;
  return (
    <h1 className="font-display text-3xl leading-[1.05] font-bold tracking-tight text-balance wrap-anywhere sm:text-5xl">
      {phrase.map((part, i) => (typeof part === "string" ? part : <span key={i} style={{ color: colorOf(part.group) }}>{part.text}</span>))}
    </h1>
  );
}

export function ViewSwitch({ views, view, onView }: { views: { id: View; label: string }[]; view: View; onView: (view: View) => void }) {
  return (
    <div role="group" aria-label="What the colors mean" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-card p-1">
      {views.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={view === id}
          onClick={() => onView(id)}
          className="h-10 shrink-0 rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-accent aria-pressed:text-primary sm:h-9"
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Legend({ grouping, lit, onLit }: { grouping: Grouping; lit: string | null; onLit: (id: string | null) => void }) {
  const picked = grouping.groups.find((group) => group.id === lit);
  return (
    <div className="space-y-1">
      <ul className="-mx-2 flex flex-wrap gap-x-1">
        {grouping.groups.map((group) => (
          <li key={group.id}>
            <button
              type="button"
              aria-pressed={lit === group.id}
              onClick={() => onLit(lit === group.id ? null : group.id)}
              className={`flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-accent sm:min-h-9 ${lit && lit !== group.id ? "opacity-55" : ""}`}
            >
              <Swatch color={group.color} hollow={group.hollow} />
              {group.label} <span className="text-muted-foreground tabular-nums">{NUMBER.format(group.count)}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="min-h-6 text-sm text-muted-foreground">
        {picked ? (
          <>
            See them in the stars table:{" "}
            {picked.links.map((link, i) => (
              <span key={link.label}>{i > 0 && ", "}<StarsLink search={link.search}>{link.label}</StarsLink> {NUMBER.format(link.count)}</span>
            ))}
          </>
        ) : "Press a color to light only those repos."}
      </p>
    </div>
  );
}

const ROWS = 100;

/** The same stars as a table, for reading in order or with a screen reader. */
function StarsTable({ repos, now, onOpen }: { repos: Repo[]; now: number; onOpen: (repo: Repo) => void }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(ROWS);
  const newest = useMemo(() => (open ? [...repos].sort((a, b) => (b.starred_at ?? "").localeCompare(a.starred_at ?? "")) : []), [open, repos]);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)} className="text-sm">
      <summary className="w-fit cursor-pointer rounded-sm py-2 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">Read it as a table</summary>
      {open && (
        <>
          <table className="mt-2 w-full text-left">
            <thead className="text-muted-foreground">
              <tr><th className="py-2 pr-4 font-medium">Repo</th><th className="py-2 pr-4 font-medium">Starred</th><th className="hidden py-2 pr-4 font-medium sm:table-cell">Language</th><th className="py-2 font-medium">State</th></tr>
            </thead>
            <tbody>
              {newest.slice(0, rows).map((repo) => (
                <tr key={repo.id} className="border-t">
                  <td className="py-1.5 pr-4 wrap-anywhere"><button type="button" onClick={() => onOpen(repo)} className="rounded-sm py-1 text-left font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{repo.full_name}</button></td>
                  <td className="py-1.5 pr-4 text-muted-foreground">{repo.starred_at ? monthOf(repo.starred_at) : "unknown"}</td>
                  <td className="hidden py-1.5 pr-4 text-muted-foreground sm:table-cell">{repo.language ?? "none"}</td>
                  <td className="py-1.5 text-muted-foreground">{lifeWords(repo, now)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows < newest.length && <Button variant="outline" className="mt-3 w-full" onClick={() => setRows(rows + ROWS)}>Show {Math.min(ROWS, newest.length - rows)} more</Button>}
        </>
      )}
    </details>
  );
}

export function StarDots({ repos, grouping, now, onOpen }: { repos: Repo[]; grouping: Grouping; now: number; onOpen: (repo: Repo) => void }) {
  const { ref, width } = useWidth();
  const [lit, setLit] = useState<string | null>(null);

  const stacks = useMemo(() => {
    const order = new Map(grouping.groups.map((group, i) => [group.id, i]));
    return stackStars(repos, { width, tallest: TALLEST, now, rank: (repo) => order.get(grouping.of(repo)[0]) ?? order.size });
  }, [repos, grouping, width, now]);
  const dots = useMemo(() => {
    const colors = new Map(grouping.groups.map((group) => [group.id, group.color]));
    return stacks.dots.map(({ repo, x, y }): Dot<Repo> => {
      const groups = grouping.of(repo);
      return { repo, x, y, radius: stacks.radius, color: colors.get(groups[0])!, hollow: repo.is_archived, faded: lit !== null && !groups.includes(lit) };
    });
  }, [stacks, grouping, lit]);

  return (
    <div className="space-y-4">
      <div ref={ref} style={{ minHeight: width === 0 ? TALLEST : undefined }}>
        {width > 0 && (
          <DotPlot
            dots={dots}
            width={stacks.width}
            height={stacks.height + AXIS}
            label={`${dots.length} stars, one dot each, in a column for each ${stacks.unit}.`}
            nameOf={(repo) => repo.full_name}
            factsOf={(repo) => `${repo.language ? `${repo.language}, ` : ""}${starredWords(repo)}, ${lifeWords(repo, now)}`}
            onOpen={onOpen}
          >
            {stacks.years.map(({ year, x }) => (
              <g key={year}>
                <line x1={x} x2={x} y1={0} y2={stacks.height + AXIS - 4} className="stroke-border" />
                <text x={x + 4} y={stacks.height + AXIS - 6} className="fill-muted-foreground text-[13px] font-medium">{year}</text>
              </g>
            ))}
          </DotPlot>
        )}
      </div>
      <Legend grouping={grouping} lit={lit} onLit={setLit} />
      <StarsTable repos={repos} now={now} onOpen={onOpen} />
    </div>
  );
}
