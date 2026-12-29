import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { CopyButton } from "@/components/copy-button";
import { PostOnBluesky, PostOnX, hasShareSheet } from "@/components/share-buttons";
import { buttonVariants } from "@/components/ui/button";
import { UsernameForm } from "@/components/username-form";
import { Deck, DeckWait } from "@/components/wrapped/deck";
import { DEMO } from "@/lib/demo";
import { validLogin } from "@/lib/published-list";
import { sameLogin, savedLogin } from "@/lib/visitor";
import { NO_ANSWER, postText, readYear, readmeSnippet, wrappedLink, type WrappedYear } from "@/lib/wrapped";
import { pageHead } from "@/lib/page-heads";
import { CLASSES } from "../../server/character";
import { wrappedTitle } from "../../server/previews";
import { countText, summaryLine } from "../../server/wrapped";
import { storyAbout } from "../../server/wrapped-stories";

// Someone's year of stars. The slides are the page: they stand at full height beside what the
// year says about the person, and everything else waits below.

export const Route = createFileRoute("/wrapped_/$login")({
  head: ({ params }) => pageHead(`/wrapped/${params.login}`, wrappedTitle(params.login)),
  component: YearPage,
});

function YearPage() {
  const login = Route.useParams().login.trim().replace(/^@/, "");
  const navigate = useNavigate();
  const pick = (name: string) => void navigate({ to: "/wrapped/$login", params: { login: name } });
  if (!validLogin(login)) return <Instead says="That isn't a GitHub username." onPick={pick} />;
  return <Year key={login.toLowerCase()} login={login} onPick={pick} />;
}

function Year({ login, onPick }: { login: string; onPick: (login: string) => void }) {
  const [result, setResult] = useState<WrappedYear | string | null>(null);
  useEffect(() => {
    let live = true;
    readYear(login).then(
      (year) => live && setResult(year),
      (error: unknown) => live && setResult(error instanceof Error ? error.message : NO_ANSWER),
    );
    return () => {
      live = false;
    };
  }, [login]);

  if (typeof result === "string") return <Instead says={result} onPick={onPick} />;
  if (result === null) {
    return (
      <div role="status">
        <Spread mine={sameLogin(savedLogin(), login)} title={`Reading ${login}'s year`} says="The first time takes a few seconds." deck={<DeckWait />} />
      </div>
    );
  }
  return <Told year={result} onPick={onPick} />;
}

function Told({ year, onPick }: { year: WrappedYear; onPick: (login: string) => void }) {
  const { login, stats } = year;
  const visitor = savedLogin();
  const mine = sameLogin(visitor, login);
  const whose = mine ? "Your" : `${login}'s`;
  const text = postText(year, mine);
  const url = wrappedLink(login);
  // On a phone the slide's own Share button leads; here the post is the way to share.
  const leads = mine && !hasShareSheet() ? "default" : "outline";
  const named = `${whose} ${stats.year} in GitHub stars${stats.soFar ? " so far" : ""}`;
  const type = stats.starType && CLASSES[stats.starType.klass];

  return (
    <div className="space-y-12">
      <Spread
        mine={mine}
        title={type ? <>{stats.year} made {mine ? "you" : login} {/^[AEIOU]/.test(type.label) ? "an" : "a"} <span style={{ color: type.color }}>{type.label}</span></> : named}
        says={type ? `${named}: ${summaryLine(stats)}` : summaryLine(stats)}
        deck={<Deck year={year} mine={mine} post={`${text} ${url}`} />}
      >
        {year.stories.length > 0 && (
          <ul aria-label="Star stories" className="space-y-5">
            {year.stories.map((story) => <li key={story} className="font-display text-xl leading-snug font-semibold text-pretty wrap-anywhere 2xl:text-2xl">{mine ? story : storyAbout(story, login)}</li>)}
          </ul>
        )}
        {!mine && <MakeYours visitor={visitor} onPick={onPick} />}
        <div className="flex flex-wrap items-center gap-2">
          <PostOnX text={text} url={url} className={buttonVariants({ variant: leads, size: "lg" })} />
          <PostOnBluesky text={text} url={url} className={buttonVariants({ variant: "outline", size: "icon-lg" })} />
          <CopyButton text={readmeSnippet(year)} label="Copy for README" size="lg" />
        </div>
      </Spread>
      <div className="grid gap-8 border-t pt-8 md:grid-cols-2">
        <SortStars year={year} whose={mine ? "your" : `${login}'s`} />
        {(mine || visitor) && (
          <section className="max-w-xl space-y-3">
            <h2 className="font-display text-2xl font-bold">Look up someone else</h2>
            <UsernameForm action="See their year" other onPick={onPick} />
          </section>
        )}
      </div>
      <p className="text-sm text-muted-foreground">Public stars only, read from GitHub once a day. Months are counted in UTC.</p>
    </div>
  );
}

/** What the year says beside the slides that show it; on a phone the slides come right after the headline. */
function Spread({ mine, title, says, deck, children }: { mine: boolean; title: ReactNode; says: string; deck: ReactNode; children?: ReactNode }) {
  return (
    <div className="grid gap-x-12 gap-y-4 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] xl:grid-rows-[auto_1fr] 2xl:grid-cols-[minmax(0,34rem)_minmax(0,1fr)]">
      {/* The headline's lines are kept while the year is read, so the slides below stay where they are; someone else's name takes a line of its own. */}
      <h1 className={`min-h-[2lh] font-display text-3xl font-bold tracking-tight text-balance wrap-anywhere sm:text-5xl xl:pt-6 ${mine ? "" : "max-sm:min-h-[3lh]"}`}>{title}</h1>
      <div className="min-w-0 xl:row-span-2">{deck}</div>
      <div className="space-y-8">
        <p className="text-muted-foreground text-pretty">{says}</p>
        {children}
      </div>
    </div>
  );
}

/** Most people here followed a friend's link, so their own year is the way on. */
function MakeYours({ visitor, onPick }: { visitor: string | undefined; onPick: (login: string) => void }) {
  if (visitor) return <Link to="/wrapped/$login" params={{ login: visitor }} className={`${buttonVariants()} h-12 px-6 text-base`}>See your year</Link>;
  return (
    <section className="max-w-md space-y-3">
      <h2 className="font-display text-2xl font-bold">Make yours</h2>
      <UsernameForm action="See my year" onPick={onPick} />
    </section>
  );
}

/** The organizer reads someone's latest 500 stars, so a bigger year is only "your stars". */
const SORTED_AT_MOST = 500;

function SortStars({ year: { login, stats }, whose }: { year: WrappedYear; whose: string }) {
  const all = DEMO && stats.count > 0 && stats.count <= SORTED_AT_MOST && !stats.capped;
  return (
    // Only the demo can open on another person's stars; your own copy holds yours.
    <Link to="/organize" search={DEMO ? { user: login } : {}} className="group block self-start rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-8 focus-visible:ring-offset-background">
      <span className="block font-display text-2xl font-bold text-balance">Sort {all ? `these ${countText(stats)}` : DEMO ? whose : "your"} stars into Lists</span>
      <span className="mt-1.5 block text-muted-foreground transition-colors group-hover:text-foreground">Open the organizer <span aria-hidden className="inline-block transition-transform group-hover:translate-x-1 motion-reduce:transition-none">→</span></span>
    </Link>
  );
}

/** In place of a year that can't be shown: why, and a way to try another name. */
function Instead({ says, onPick }: { says: string; onPick: (login: string) => void }) {
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-xl flex-col justify-center gap-6">
      <h1 className="font-display text-3xl font-bold tracking-tight text-balance">{says}</h1>
      <UsernameForm action="See my year" examples other={savedLogin() !== undefined} onPick={onPick} />
    </div>
  );
}
