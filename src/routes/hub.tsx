import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Figure } from "@/components/battle/figure";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { HomeAbout } from "@/components/home-about";
import { StarStard } from "@/components/star-stard";
import { DEMO } from "@/lib/demo";
import { CARD_ORIGIN, validLogin } from "@/lib/published-list";
import { readDeadStars, replacementsFor, type DeadStars } from "@/lib/dead-stars";
import { fetchPlayer, type Player } from "@/lib/run";
import { saveLogin, savedLogin } from "@/lib/visitor";
import { CLASSES, defaultLook } from "../../server/character";
import type { WrappedStats } from "../../server/wrapped";

// The front page: type a GitHub username and see what Stard makes of those stars, one
// room per tool. Each room fills in when its own read lands, so the slowest read (the
// game's, several seconds cold) never holds up the others, and every button works
// before anything has loaded.

const EXAMPLES = ["sindresorhus", "antfu", "gaearon"];
const Lineup3D = lazy(() => import("@/components/battle/lineup3d"));

export const Route = createFileRoute("/hub")({
  component: HubPage,
  validateSearch: (search: Record<string, unknown>): { user?: string } => ({
    user: typeof search.user === "string" && validLogin(search.user) ? search.user.trim() : undefined,
  }),
});

function HubPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const login = search.user ?? savedLogin();
  const [typed, setTyped] = useState(login ?? "");

  // Only a name typed here is remembered: a shared link or an example is someone else's hub.
  function go(name: string, own: boolean) {
    if (own) saveLogin(name);
    setTyped(name);
    // The search box glides from the middle of the page to the top as the hub builds.
    void navigate({ to: "/hub", search: { user: name }, viewTransition: true });
  }

  function open(event: React.FormEvent) {
    event.preventDefault();
    const name = typed.trim().replace(/^@/, "");
    if (validLogin(name)) go(name, true);
  }

  return (
    <div className={`mx-auto max-w-5xl space-y-4 ${login ? "" : "flex min-h-[70dvh] flex-col justify-center"}`}>
      {!login && (
        <div className="space-y-2 text-center">
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Find the dead repos in your GitHub stars</h1>
          <p className="mx-auto max-w-md text-muted-foreground">See which starred repos were archived, and what to use now. Then sort the rest, see your year in stars, make README cards or play with them.</p>
        </div>
      )}
      <form onSubmit={open} className="mx-auto flex w-full max-w-xl gap-2" style={{ viewTransitionName: "hub-search" }}>
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Your GitHub username" aria-label="GitHub username" autoCapitalize="off" autoComplete="off" spellCheck={false} className="h-12 text-base" />
        <Button type="submit" className="h-12 px-5" disabled={!validLogin(typed.trim().replace(/^@/, ""))}>Go</Button>
      </form>
      {!login && (
        <p className="text-center text-sm text-muted-foreground">
          No sign-in. Or try{" "}
          {EXAMPLES.map((name, i) => (
            <span key={name}>
              <button type="button" className="font-medium text-foreground underline-offset-4 hover:underline" onClick={() => go(name, false)}>{name}</button>
              {i < EXAMPLES.length - 1 ? ", " : ""}
            </span>
          ))}
        </p>
      )}
      {login && <Hub key={login.toLowerCase()} login={login} />}
      {!login && <HomeAbout />}
      {login && <p className="text-center text-sm text-muted-foreground">
        Guides: <a href="/guides/github-wrapped-stars/" className="underline-offset-4 hover:underline">GitHub Wrapped 2026</a>
        {" · "}<a href="/guides/github-profile-readme-cards/" className="underline-offset-4 hover:underline">profile README cards</a>
        {" · "}<a href="/guides/" className="underline-offset-4 hover:underline">all guides</a>
      </p>}
    </div>
  );
}

type Read<T> = { state: "reading" } | { state: "ok"; value: T } | { state: "failed" };

/** One read for the hub, started when the hub opens. */
function useRead<T>(read: () => Promise<T>): Read<T> {
  const [result, setResult] = useState<Read<T>>({ state: "reading" });
  useEffect(() => {
    let live = true;
    read().then(
      (value) => live && setResult({ state: "ok", value }),
      () => live && setResult({ state: "failed" }),
    );
    return () => {
      live = false;
    };
    // The hub is keyed by login, so each read runs once per hub.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return result;
}

async function json<T>(path: string): Promise<T> {
  const response = await fetch(`${CARD_ORIGIN}${path}`);
  if (!response.ok) throw new Error(String(response.status));
  return (await response.json()) as T;
}

type GitHubList = { name: string; repoGithubIds: number[] };

function Hub({ login }: { login: string }) {
  const player = useRead<Player>(() => fetchPlayer(login));
  const year = useRead<{ stats: WrappedStats }>(() => json(`/api/wrapped/stats?user=${encodeURIComponent(login)}`));
  const lists = useRead<{ lists: GitHubList[] }>(() => json(`/api/lists?user=${encodeURIComponent(login)}`));
  const dead = useRead<DeadStars>(() => readDeadStars(login));
  const [wrappedDrawn, setWrappedDrawn] = useState(false);
  const [topDrawn, setTopDrawn] = useState(false);

  // The figure is drawn from the username at once, then dressed in the look from their profile README.
  const character = player.state === "ok" ? player.value.character : null;
  const look = character?.look ?? defaultLook(login);
  const type = year.state === "ok" ? year.value.stats.starType : null;
  const color = type ? CLASSES[type.klass].color : character ? CLASSES[character.klass].color : "#3a4049";
  const team = player.state === "ok" ? player.value.team : [];
  const strongest = [...team].sort((a, b) => b.level - a.level).slice(0, 3);
  const topFour = team.filter((t) => !t.fullName.toLowerCase().startsWith(`${login.toLowerCase()}/`)).sort((a, b) => b.stars - a.stars).slice(0, 4);

  return (
    <>
      <section className="grid grid-cols-[auto_1fr] items-center gap-4 rounded-xl border bg-card p-4">
        <div className="hub-figure rounded-lg transition-colors duration-300" style={{ background: color }}>
          <Figure look={look} className="h-28 w-auto" />
        </div>
        <div className="min-w-0 space-y-1">
          <h2 className="truncate font-display text-2xl font-bold">{login}</h2>
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {character ? (
              <span className="hub-in">Lv <b className="text-foreground">{character.level}</b> · {team.length} cards</span>
            ) : player.state === "failed" ? (
              <span>GitHub didn't answer. Try again in a minute.</span>
            ) : (
              <span>Reading your stars…</span>
            )}
            {type && <span className="hub-in rounded-full px-2 font-semibold text-white" style={{ background: CLASSES[type.klass].color }}>{CLASSES[type.klass].label} · {type.fact}</span>}
          </p>
        </div>
      </section>

      <DeadRoom login={login} dead={dead} />

      <div className="grid gap-3 md:grid-cols-2">
        <Room title={`${year.state === "ok" ? year.value.stats.year : ""} Wrapped`.trim()} actions={<a className="hub-button hub-go" href={`/wrapped/${login}`}>See my year →</a>}>
          {!wrappedDrawn && <Waiting height="h-44" line="Counting your year" />}
          <img src={`${CARD_ORIGIN}/api/card/wrapped/poster.png?user=${encodeURIComponent(login)}`} alt={`${login}'s year in GitHub stars`} onLoad={() => setWrappedDrawn(true)} className={wrappedDrawn ? "hub-in w-full rounded-lg" : "hidden"} />
        </Room>

        <Room title="Play" actions={<><Link className="hub-button hub-go" to="/run" search={{ me: login }}>Play</Link><Link className="hub-button" to="/battle" search={{ a: login }}>Battle a friend</Link></>}>
          <div className="relative aspect-[16/10] overflow-hidden rounded-lg bg-[#080b0f]">
            <Suspense fallback={null}>
              <Lineup3D look={look} cards={strongest} />
            </Suspense>
            {player.state === "reading" && <p className="absolute inset-x-0 bottom-2 text-center text-xs text-white/70">Dealing your cards…</p>}
            {player.state === "failed" && <p className="absolute inset-x-0 bottom-2 text-center text-xs text-white/70">Your cards couldn't be read. Play still works.</p>}
          </div>
          {strongest.length > 0 && (
            <div className="hub-in grid grid-cols-3 gap-2 text-center">
              {[strongest[1], strongest[0], strongest[2]].map((card, i) =>
                card ? (
                  <div key={card.fullName} className="min-w-0">
                    <p className="truncate text-sm font-semibold">{card.fullName.split("/")[1]}</p>
                    <p className="text-xs text-muted-foreground">Lv {card.level} · {card.type}</p>
                  </div>
                ) : (
                  <div key={i} />
                ),
              )}
            </div>
          )}
        </Room>

        <Room title="Profile README" actions={<Link className="hub-button hub-go" to="/compose" search={{ user: login }}>Compose my README</Link>}>
          {(player.state === "reading" || (topFour.length > 0 && !topDrawn)) && <Waiting height="h-36" line="Picking your top four" />}
          {topFour.length > 0 && (
            <img src={`${CARD_ORIGIN}/api/card/top4.svg?user=${encodeURIComponent(login)}&repos=${topFour.map((t) => t.fullName).join(",")}`} alt={`Top four: ${topFour.map((t) => t.fullName).join(", ")}`} onLoad={() => setTopDrawn(true)} className={topDrawn ? "hub-in w-full rounded-lg" : "hidden"} />
          )}
          {player.state !== "reading" && topFour.length === 0 && <p className="text-sm text-muted-foreground">Cards for your profile README: top four, reviews and Lists.</p>}
        </Room>

        <Room title="Organize" actions={<Link className="hub-button hub-go" to="/organize" search={{ user: login }}>Sort my stars</Link>}>
          {lists.state === "reading" && <Waiting height="h-28" line="Reading your Lists" />}
          {lists.state === "failed" && <p className="text-sm text-muted-foreground">Your Lists couldn't be read. Sorting still works.</p>}
          {lists.state === "ok" && (
            <div className="hub-in space-y-2">
              <p><span className="font-display text-4xl font-bold">{lists.value.lists.length}</span> <span className="text-sm text-muted-foreground">Lists · {lists.value.lists.reduce((n, l) => n + l.repoGithubIds.length, 0)} repos sorted</span></p>
              {lists.value.lists.length === 0 && <p className="text-sm text-muted-foreground">No Lists yet. See all your stars in one table, and which repos are archived.</p>}
              {lists.value.lists.slice(0, 3).map((list) => (
                <div key={list.name} className="flex justify-between gap-3 rounded-md bg-muted/40 px-3 py-2 text-sm font-medium">
                  <span className="truncate">{list.name}</span>
                  <span className="text-muted-foreground">{list.repoGithubIds.length}</span>
                </div>
              ))}
            </div>
          )}
        </Room>
      </div>
      {DEMO && <p className="text-center"><StarStard /></p>}
    </>
  );
}

function DeadRoom({ login, dead }: { login: string; dead: Read<DeadStars> }) {
  const archived = dead.state === "ok" ? dead.value.archived : [];
  const swaps = archived.flatMap((repo) => replacementsFor(repo.full_name).slice(0, 1).map((pick) => ({ repo, pick }))).slice(0, 3);
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-4 rounded-xl border bg-card p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:items-center">
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Dead stars</h3>
        {dead.state === "reading" && <Waiting height="h-14" line="Looking for dead repos" />}
        {dead.state === "failed" && <p className="text-sm text-muted-foreground">Your stars couldn't be checked. Try again later.</p>}
        {dead.state === "ok" && (
          <p className="hub-in">
            <span className="font-display text-4xl font-bold">{archived.length}</span>{" "}
            <span className="text-sm text-muted-foreground">of {dead.value.more ? "your oldest " : ""}{dead.value.read.toLocaleString("en-US")} stars are archived repos</span>
          </p>
        )}
        <Link className="hub-button hub-go" to="/dead" search={{ user: login }}>See what to use now</Link>
      </div>
      {swaps.length > 0 && (
        <ul className="hub-in space-y-2 text-sm">
          {swaps.map(({ repo, pick }) => (
            <li key={repo.id} className="flex items-center gap-2 rounded-md bg-muted/40 px-3 py-2 font-medium">
              <span className="min-w-0 flex-1 truncate text-muted-foreground line-through">{repo.name}</span>
              <span aria-label="now use">→</span>
              <span className="min-w-0 flex-1 truncate">{pick.name.endsWith(`/${repo.name}`) ? pick.name : pick.name.split("/")[1]}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Room({ title, actions, children }: { title: string; actions: ReactNode; children: ReactNode }) {
  return (
    <section className="flex min-h-64 flex-col gap-3 rounded-xl border bg-card p-4">
      <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{title}</h3>
      <div className="flex flex-1 flex-col justify-center gap-2">{children}</div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </section>
  );
}

function Waiting({ height, line }: { height: string; line: string }) {
  return (
    <>
      <div className={`hub-wait ${height} rounded-lg`} />
      <p className="text-sm text-muted-foreground">{line}</p>
    </>
  );
}
