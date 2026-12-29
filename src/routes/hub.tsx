import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { LineupScene } from "@/components/battle/lineup-scene";
import { HomeAbout } from "@/components/home-about";
import { buttonVariants } from "@/components/ui/button";
import { UsernameForm } from "@/components/username-form";
import { readDeadStars, type DeadStars } from "@/lib/dead-stars";
import { readFinds, type Finds } from "@/lib/finds";
import { CARD_ORIGIN, validLogin } from "@/lib/published-list";
import { fetchPlayer, type Player } from "@/lib/run";
import { useIsDesktop } from "@/hooks/use-media-query";
import { useRead, type Read } from "@/lib/use-read";
import { sameLogin, savedLogin } from "@/lib/visitor";
import { CLASSES } from "../../server/character";
import type { WrappedStats } from "../../server/wrapped";

// The front page: type a GitHub username and meet that person's stars. Their character and
// strongest repos stand on the board, and beside them is one fact from each part of Stard, which
// leads there. Each fact fills in when its own read lands, so the slowest never holds up the
// others, and every link works before anything has loaded.

export const Route = createFileRoute("/hub")({
  component: HubPage,
  validateSearch: (search: Record<string, unknown>): { user?: string } => ({
    user: typeof search.user === "string" && validLogin(search.user) ? search.user.trim() : undefined,
  }),
});

const NUMBER = new Intl.NumberFormat("en-US");

function HubPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const login = search.user ?? savedLogin();
  const go = (name: string) => void navigate({ to: "/hub", search: { user: name }, viewTransition: true });

  if (login) return <Hub key={login.toLowerCase()} login={login} onPick={go} />;
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-5xl flex-col justify-center space-y-4">
      <div className="space-y-2 text-center">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Find the dead repos in your GitHub stars</h1>
        <p className="mx-auto max-w-md text-muted-foreground">See which starred repos were archived, and what to use now. Then sort the rest, see your year in stars, make README cards or play with them.</p>
      </div>
      <div className="mx-auto w-full max-w-xl text-center"><UsernameForm action="Go" examples onPick={go} /></div>
      <HomeAbout />
    </div>
  );
}

async function readYear(login: string): Promise<WrappedStats> {
  const response = await fetch(`${CARD_ORIGIN}/api/wrapped/stats?user=${encodeURIComponent(login)}`);
  if (!response.ok) throw new Error(String(response.status));
  return ((await response.json()) as { stats: WrappedStats }).stats;
}

function Hub({ login, onPick }: { login: string; onPick: (login: string) => void }) {
  const player = useRead<Player>(() => fetchPlayer(login));
  const dead = useRead<DeadStars>(() => readDeadStars(login));
  const early = useRead<Finds>(() => readFinds(login));
  const year = useRead<WrappedStats>(() => readYear(login));
  const wide = useIsDesktop();
  const mine = sameLogin(savedLogin(), login);

  return (
    <div className="-m-4 md:relative md:-m-6 md:min-h-[calc(100%+3rem)]">
      <LineupScene login={login} player={player} aside={wide ? 0.25 : 0} className="h-[42dvh] md:absolute! md:inset-0 md:h-auto" />
      <div className="pointer-events-none absolute inset-0 hidden bg-linear-to-r from-[#080b0f] from-35% to-transparent to-65% md:block" />
      <div className="space-y-9 p-4 md:relative md:max-w-[36rem] md:p-11 md:pt-14">
        <header className="space-y-2">
          <h1 className={`font-display font-bold tracking-tight wrap-anywhere ${login.length > 14 ? "text-3xl lg:text-4xl" : "text-4xl lg:text-6xl"}`}>{login}</h1>
          <p className="text-muted-foreground md:text-lg">{starsLine(dead)}</p>
        </header>
        <Fact wait={dead.state === "reading"} link={(className, words) => <Link to="/dead" search={{ user: login }} className={className}>{words}</Link>} leads="See what to use now">
          <DeadFact dead={dead} />
        </Fact>
        <Fact wait={early.state === "reading"} link={(className, words) => <Link to="/finds" search={{ user: login }} className={className}>{words}</Link>} leads={`What else ${mine ? "you" : "they"} found early`}>
          <EarlyFact early={early} who={mine ? "You" : "They"} />
        </Fact>
        <Fact wait={year.state === "reading"} link={(className, words) => <a href={`${CARD_ORIGIN}/wrapped/${login}`} className={className}>{words}</a>} leads={`${mine ? "Your" : "Their"} year in stars`}>
          <YearFact year={year} who={mine ? "you" : "them"} />
        </Fact>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/run" search={{ me: login }} className={`${buttonVariants()} h-13 px-7 text-base`}>Play a run</Link>
          <Link to="/compose" search={{ user: login }} className={`${buttonVariants({ variant: "outline" })} h-13 bg-[#080b0f]/80! px-6 text-base`}>Make README cards</Link>
        </div>
        <div className="max-w-sm pt-2"><UsernameForm action="Look up" other={savedLogin() !== undefined} onPick={onPick} /></div>
      </div>
    </div>
  );
}

function starsLine(dead: Read<DeadStars>): string {
  if (dead.state === "reading") return "Reading the stars…";
  if (dead.state === "failed") return "GitHub didn't answer for every fact here. Try again in a minute.";
  return `${dead.value.more ? "The oldest " : ""}${NUMBER.format(dead.value.read)} stars, and they have been busy.`;
}

/** One fact as a headline, and where it leads. The space is kept while the fact is read, so nothing below it moves. */
function Fact({ wait, leads, link, children }: { wait: boolean; leads: string; link: (className: string, words: ReactNode) => ReactNode; children: ReactNode }) {
  return link(
    "group block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-8 focus-visible:ring-offset-[#080b0f]",
    <>
      {wait ? <span className="hub-wait block h-8 w-72 max-w-full rounded-md" /> : <span className="hub-in block font-display text-2xl leading-tight font-bold text-balance md:text-3xl">{children}</span>}
      <span className="mt-1.5 block text-muted-foreground transition-colors group-hover:text-foreground">{leads} <span aria-hidden className="inline-block transition-transform group-hover:translate-x-1 motion-reduce:transition-none">→</span></span>
    </>,
  );
}

function DeadFact({ dead }: { dead: Read<DeadStars> }) {
  if (dead.state !== "ok") return <>Which of these stars are dead?</>;
  const count = dead.value.archived.length;
  return count === 0 ? <>None of them died.</> : <><span className="text-destructive">{NUMBER.format(count)}</span> of them died.</>;
}

function EarlyFact({ early, who }: { early: Read<Finds>; who: string }) {
  const best = early.state === "ok" ? early.value.finds[0] : undefined;
  if (!best) return <>What was starred before everyone else?</>;
  return <>{who} starred {best.fullName.split("/")[1]} at <span className="text-(--you)">{NUMBER.format(best.then)}</span>. It has <span className="text-primary">{NUMBER.format(best.now)}</span>.</>;
}

function YearFact({ year, who }: { year: Read<WrappedStats>; who: string }) {
  const type = year.state === "ok" ? year.value.starType : null;
  if (year.state !== "ok" || !type) return <>A year of stars, on one card.</>;
  const { label, color } = CLASSES[type.klass];
  return <>{year.value.year} made {who} {/^[AEIOU]/.test(label) ? "an" : "a"} <span style={{ color }}>{label}</span>.</>;
}
