import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { LineupScene } from "@/components/battle/lineup-scene";
import { HomeAbout } from "@/components/home-about";
import { buttonVariants } from "@/components/ui/button";
import { UsernameForm } from "@/components/username-form";
import { EXAMPLE } from "@/data/example-visit";
import type { DeadStars } from "@/lib/dead-stars";
import { readFinds, type Finds } from "@/lib/finds";
import { drawnScreen, useOnceLive, useSavedLogin } from "@/lib/drawn";
import { pageHead } from "@/lib/page-heads";
import { validLogin } from "@/lib/published-list";
import { fetchPlayer, type Player } from "@/lib/run";
import { useIsDesktop } from "@/hooks/use-media-query";
import { useRead, type Read } from "@/lib/use-read";
import { sameLogin, savedLogin } from "@/lib/visitor";
import { readYear, type WrappedYear } from "@/lib/wrapped";
import { CLASSES, type ClassId } from "../../server/character";
import { WRAPPED_YEAR } from "../../server/wrapped";

// The front page: type a GitHub username and meet that person's stars. Until one is typed, it shows
// an example's. Their character and strongest repos stand on the board, and beside them is one fact from each part of Stard, which
// leads there. Each fact fills in when its own read lands, so the slowest never holds up the
// others, and every link works before anything has loaded.

export const Route = createFileRoute("/hub")({
  ssr: true,
  head: () => pageHead("/"),
  component: drawnScreen(HubPage),
  validateSearch: (search: Record<string, unknown>): { user?: string } => ({
    user: typeof search.user === "string" && validLogin(search.user) ? search.user.trim() : undefined,
  }),
});

const NUMBER = new Intl.NumberFormat("en-US");

function HubPage(): ReactNode {
  const search = useOnceLive(Route.useSearch(), {});
  const saved = useSavedLogin();
  const navigate = useNavigate();
  const login = search.user ?? saved;
  const go = (name: string) => void navigate({ to: "/hub", search: { user: name }, viewTransition: true });

  return login ? <Hub key={login.toLowerCase()} login={login} onPick={go} /> : <FirstVisit onPick={go} />;
}

function FirstVisit({ onPick }: { onPick: (login: string) => void }) {
  const { login } = EXAMPLE.player;
  return (
    <>
      <Stage login={login} player={{ state: "ok", value: EXAMPLE.player }} more>
        <div className="space-y-5">
          <h1 className="font-display text-4xl leading-[1.05] font-bold tracking-tight text-balance lg:text-6xl">Find the dead repos in your GitHub stars</h1>
          <div className="max-w-[26rem]"><UsernameForm page="/hub" action="Go" examples onPick={onPick} /></div>
        </div>
        <div className="space-y-5">
          <h2 className="font-semibold md:text-lg">Report for @{login}</h2>
          <Fact link={(className, words) => <Link to="/dead" search={{ user: login }} className={className}>{words}</Link>}><DeadFact count={EXAMPLE.dead} of="these stars" /></Fact>
          <Fact link={(className, words) => <Link to="/finds" search={{ user: login }} className={className}>{words}</Link>}><EarlyFact best={EXAMPLE.early} who="They" /></Fact>
          <Fact link={(className, words) => <Link to="/wrapped/$login" params={{ login }} className={className}>{words}</Link>}><YearFact {...EXAMPLE.year} who="them" /></Fact>
        </div>
      </Stage>
      <HomeAbout />
    </>
  );
}

/** The board, with words over its left. On a phone the board stands above them. `more` when the page goes on below it. */
function Stage({ login, player, more = false, children }: { login: string; player: Read<Player>; more?: boolean; children: ReactNode }) {
  const wide = useIsDesktop();
  return (
    <div className={`-mx-4 -mt-4 md:relative md:-mx-6 md:-mt-6 md:min-h-[calc(100%+3rem)] ${more ? "" : "-mb-4 md:-mb-6"}`}>
      <LineupScene login={login} player={player} aside={wide ? 0.25 : 0} className={`${more ? "h-[30dvh]" : "h-[42dvh]"} md:absolute! md:inset-0 md:h-auto`} />
      <div className="pointer-events-none absolute inset-0 hidden bg-linear-to-r from-[#080b0f] from-35% to-transparent to-65% md:block" />
      {more && <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-40 bg-linear-to-t from-background to-transparent md:block" />}
      <div className="space-y-9 p-4 md:relative md:max-w-[36rem] md:p-11 md:pt-14">{children}</div>
    </div>
  );
}

function Hub({ login, onPick }: { login: string; onPick: (login: string) => void }) {
  const player = useRead<Player>(() => fetchPlayer(login));
  const dead = useRead<DeadStars>(async () => (await import("@/lib/dead-stars")).readDeadStars(login));
  const early = useRead<Finds>(() => readFinds(login));
  const year = useRead<WrappedYear>(() => readYear(login));
  const mine = sameLogin(savedLogin(), login);

  return (
    <Stage login={login} player={player}>
      <header className="space-y-2">
        <h1 className={`font-display font-bold tracking-tight wrap-anywhere ${login.length > 14 ? "text-3xl lg:text-4xl" : "text-4xl lg:text-6xl"}`}>{login}</h1>
        <p className="text-muted-foreground md:text-lg">{starsLine(dead)}</p>
      </header>
      <Fact wait={dead.state === "reading"} link={(className, words) => <Link to="/dead" search={{ user: login }} className={className}>{words}</Link>}>
        <DeadFact count={dead.state === "ok" ? dead.value.archived.length : undefined} />
      </Fact>
      <Fact wait={early.state === "reading"} link={(className, words) => <Link to="/finds" search={{ user: login }} className={className}>{words}</Link>}>
        <EarlyFact best={early.state === "ok" ? early.value.finds[0] : undefined} who={mine ? "You" : "They"} />
      </Fact>
      <Fact wait={year.state === "reading"} link={(className, words) => <Link to="/wrapped/$login" params={{ login }} className={className}>{words}</Link>}>
        <YearFact year={year.state === "ok" ? year.value.stats.year : undefined} klass={year.state === "ok" ? year.value.stats.starType?.klass : undefined} who={mine ? "you" : "them"} />
      </Fact>
      <div className="flex flex-wrap gap-3 pt-2">
        <Link to="/run" search={{ me: login }} className={`${buttonVariants()} h-13 px-9 text-base`}>Play</Link>
        <Link to="/compose" search={{ user: login }} className={`${buttonVariants({ variant: "outline" })} h-13 bg-[#080b0f]/80! px-6 text-base`}>Make README cards</Link>
      </div>
      <div className="max-w-sm pt-2"><UsernameForm page="/hub" action="Look up" other={savedLogin() !== undefined} onPick={onPick} /></div>
    </Stage>
  );
}

function starsLine(dead: Read<DeadStars>): string {
  if (dead.state === "reading") return "Reading the stars…";
  if (dead.state === "failed") return "GitHub didn't answer for every fact here. Try again in a minute.";
  return `${dead.value.more ? "The oldest " : ""}${NUMBER.format(dead.value.read)} stars`;
}

/** One fact, and the way to the page it comes from. The space is kept while the fact is read, so nothing below it moves. */
function Fact({ wait = false, link, children }: { wait?: boolean; link: (className: string, words: ReactNode) => ReactNode; children: ReactNode }) {
  return link(
    "group block w-fit max-w-full rounded-lg font-display text-2xl leading-tight font-bold text-balance outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-8 focus-visible:ring-offset-[#080b0f] md:text-3xl",
    wait ? <span className="hub-wait block h-8 w-72 max-w-full rounded-md" /> : (
      <span className="hub-in block">
        {children} <span aria-hidden className="inline-block font-sans font-normal text-muted-foreground transition group-hover:translate-x-1 group-hover:text-foreground motion-reduce:transition-none">→</span>
      </span>
    ),
  );
}

function DeadFact({ count, of = "them" }: { count: number | undefined; of?: string }) {
  if (count === undefined) return <>Dead repos</>;
  return count === 0 ? <>None of {of} died.</> : <><span className="text-destructive">{NUMBER.format(count)}</span> of {of} died.</>;
}

function EarlyFact({ best, who }: { best: Pick<Finds["finds"][number], "fullName" | "then" | "now"> | undefined; who: string }) {
  if (!best) return <>Early finds</>;
  return <>{who} starred {best.fullName.split("/")[1]} at <span className="text-(--you)">{NUMBER.format(best.then)}</span>. It has <span className="text-primary">{NUMBER.format(best.now)}</span>.</>;
}

function YearFact({ year, klass, who }: { year: number | undefined; klass: ClassId | undefined; who: string }) {
  if (!year || !klass) return <>{WRAPPED_YEAR} Wrapped</>;
  const { label, color } = CLASSES[klass];
  return <>{year} made {who} {/^[AEIOU]/.test(label) ? "an" : "a"} <span style={{ color }}>{label}</span>.</>;
}
