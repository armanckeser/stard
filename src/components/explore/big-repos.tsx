import { useMemo } from "react";
import { DotPlot, type Dot } from "@/components/explore/dot-plot";
import { StarsLink } from "@/components/explore/stars-link";
import { Swatch } from "@/components/explore/swatch";
import { useWidth } from "@/hooks/use-width";
import { bigStory, placeLabels, repoName, type BigStory } from "@/lib/big-repos";
import { compact } from "@/lib/card-colors";
import type { Repo } from "@/lib/collections";
import { starsLink } from "@/lib/freshness";
import { daysQuiet, LIFE_COLOR, lifeOf, lifeWords, type Reading, type StarsSearch } from "@/lib/taste";

// How big each repo is against how long it has been quiet.

const NUMBER = new Intl.NumberFormat("en-US");
const GUIDES = [{ days: 7, label: "1 week" }, { days: 30, label: "1 month" }, { days: 180, label: "6 months" }, { days: 730, label: "2 years" }];
const NAME_LENGTH = 24;
/** Past this many repos the dots shrink, or they would cover each other. */
const CROWD = 1500;
const TOP = 28;
const FOOT = 34;

const shorten = (name: string) => (name.length > NAME_LENGTH ? `${name.slice(0, NAME_LENGTH - 1)}…` : name);

function Plot({ repos, story, now, width, onOpen }: { repos: Repo[]; story: BigStory<Repo>; now: number; width: number; onOpen: (repo: Repo) => void }) {
  const wide = width >= 640;
  const height = wide ? 400 : 420;
  const { dots, ticks, guides, labels } = useMemo(() => {
    const left = wide ? 84 : 66;
    const log = Math.log10;
    const most = Math.max(...repos.map((repo) => repo.stars));
    // The axis starts at the smallest repo; beside big ones, those under ten stars share its first mark.
    const least = Math.max(most >= 1000 ? 10 : 1, 10 ** Math.floor(log(Math.max(1, Math.min(...repos.map((repo) => repo.stars))))));
    const under = repos.some((repo) => repo.stars < least);
    const longest = Math.max(900, ...repos.map((repo) => daysQuiet(repo.pushed_at, now)));
    const x = (stars: number) => left + (log(Math.max(stars, least) / least) / Math.max(1, log((most * 1.1) / least))) * (width - left - 14);
    const y = (days: number) => TOP + (log(days + 1) / log(longest + 1)) * (height - TOP - FOOT);
    const small = repos.length > CROWD ? 2.25 : 3.75;
    const names = new Set(story.named.map((repo) => repo.id));
    const depth = { week: 0, recent: 0, quiet: 1, dead: 2 };
    const dots = [...repos].sort((a, b) => depth[lifeOf(a, now)] - depth[lifeOf(b, now)]).map((repo): Dot<Repo> => {
      const life = lifeOf(repo, now);
      const radius = names.has(repo.id) ? 6.5 : life === "dead" ? 5 : small;
      return { repo, x: x(repo.stars), y: y(daysQuiet(repo.pushed_at, now)), radius, color: LIFE_COLOR[life === "week" ? "recent" : life], hollow: life === "dead" };
    });
    const at = new Map(dots.map((dot) => [dot.repo.id, dot]));
    const marks = story.named.map((repo) => ({ id: repo.id, x: at.get(repo.id)!.x, y: at.get(repo.id)!.y, text: `${shorten(repoName(repo))} ${compact(repo.stars)}` }));
    const powers = [1, 10, 100, 1000, 10_000, 100_000].filter((stars) => stars >= least && stars <= most);
    return {
      dots,
      ticks: powers.map((stars) => ({ x: x(stars), label: stars === least && under ? `under ${stars}` : compact(stars) })),
      guides: GUIDES.map(({ days, label }) => ({ y: y(days), label })),
      labels: placeLabels(marks, { width, height: height - FOOT }),
    };
  }, [repos, story, now, wide, width, height]);

  return (
    <DotPlot
      dots={dots}
      width={width}
      height={height}
      label={`${dots.length} repos: further right has more stars, further down has gone longer without an update. ${labels.length} are named.`}
      nameOf={(repo) => repo.full_name}
      factsOf={(repo) => `${NUMBER.format(repo.stars)} stars, ${lifeWords(repo, now)}`}
      onOpen={onOpen}
      above={labels.map((label) => {
        const cut = label.text.lastIndexOf(" ");
        return (
          <text key={label.id} x={label.x} y={label.y} dominantBaseline="central" textAnchor={label.anchor} className="pointer-events-none fill-foreground stroke-background text-[13px] font-bold [paint-order:stroke] [stroke-width:5px]">
            {label.text.slice(0, cut)}<tspan className="fill-muted-foreground font-medium">{label.text.slice(cut)}</tspan>
          </text>
        );
      })}
    >
      {guides.map(({ y, label }) => (
        <g key={label}>
          <line x1={0} x2={width} y1={y} y2={y} className="stroke-border" />
          <text x={0} y={y - 6} className="fill-muted-foreground text-xs">{label}</text>
        </g>
      ))}
      {ticks.map(({ x, label }) => <text key={label} x={x} y={height - 8} textAnchor="middle" className="fill-muted-foreground text-xs">{label}</text>)}
      <text x={0} y={height - 8} className="fill-muted-foreground text-xs">Stars</text>
    </DotPlot>
  );
}

export function BigRepos({ repos, reading, onOpen }: { repos: Repo[]; reading: Reading; onOpen: (repo: Repo) => void }) {
  const { ref, width } = useWidth();
  const { now } = reading;
  const pushed = useMemo(() => repos.filter((repo) => repo.pushed_at), [repos]);
  const story = useMemo(() => bigStory(pushed, reading), [pushed, reading]);
  if (!story) return null;

  const count = (test: (repo: Repo) => boolean) => repos.filter(test).length;
  const states: { label: string; color: string; hollow?: boolean; count: number; search: StarsSearch }[] = [
    { label: "updated in the last six months", color: LIFE_COLOR.recent, count: count((repo) => ["week", "recent"].includes(lifeOf(repo, now))), search: { freshness: "+active" } },
    { label: "quiet for longer", color: LIFE_COLOR.quiet, count: count((repo) => lifeOf(repo, now) === "quiet"), search: { freshness: "+aging,+stale,+dormant" } },
    { label: "dead", color: LIFE_COLOR.dead, hollow: true, count: count((repo) => repo.is_archived), search: { archived: "+true" } },
  ];
  const overAYear = count((repo) => daysQuiet(repo.pushed_at, now) >= 365);
  const overTwo = count((repo) => daysQuiet(repo.pushed_at, now) >= 730);
  const { lead } = story;

  return (
    <section>
      <h2 className="font-display text-2xl font-bold sm:text-3xl">{story.title}</h2>
      <p className="mt-1.5 mb-6 max-w-3xl text-muted-foreground text-pretty">
        {lead && <button type="button" onClick={() => onOpen(lead)} className="rounded-sm font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring" style={{ color: story.kind === "dead" ? LIFE_COLOR.dead : story.kind === "quiet" ? LIFE_COLOR.quiet : "var(--foreground)" }}>{repoName(lead)}</button>}
        {story.line} Further right is bigger, further down is quieter for longer.
      </p>
      <div ref={ref} style={{ minHeight: 400 }}>{width > 0 && <Plot repos={pushed} story={story} now={now} width={width} onOpen={onOpen} />}</div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {states.filter((state) => state.count > 0).map(({ label, color, hollow, count: repoCount, search }) => (
          <li key={label} className="flex items-center gap-2"><Swatch color={color} hollow={hollow} /><span><StarsLink search={search}>{NUMBER.format(repoCount)}</StarsLink> {label}</span></li>
        ))}
      </ul>
      {overAYear > 0 && (
        <p className="mt-3 text-sm text-muted-foreground">
          <StarsLink search={starsLink({ freshness: "+stale,+dormant" })}>{NUMBER.format(overAYear)}</StarsLink> had no update in over a year{overTwo > 0 && <>, <StarsLink search={starsLink({ freshness: "+dormant" })}>{NUMBER.format(overTwo)}</StarsLink> of them in over two</>}{repos.some((repo) => repo.is_archived && daysQuiet(repo.pushed_at, now) >= 365) && ", dead ones included"}.
        </p>
      )}
    </section>
  );
}
