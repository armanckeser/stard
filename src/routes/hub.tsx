import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Figure } from "@/components/battle/figure";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CARD_ORIGIN, validLogin } from "@/lib/published-list";
import { fetchPlayer, type Player } from "@/lib/run";
import { CLASSES, defaultLook } from "../../server/character";
import type { WrappedStats } from "../../server/wrapped";

// The front page: type a GitHub username and see what Stard makes of those stars, one
// room per tool. Each room fills in when its own read lands, so the slowest read (the
// game's, several seconds cold) never holds up the others, and every button works
// before anything has loaded.

const LAST_LOGIN = "stard.hub.login";

function remembered(): string | undefined {
  try {
    const kept = localStorage.getItem(LAST_LOGIN);
    return kept && validLogin(kept) ? kept : undefined;
  } catch {
    return undefined;
  }
}

function remember(login: string) {
  try {
    localStorage.setItem(LAST_LOGIN, login);
  } catch {
    // Not kept past this visit; the address still carries the name.
  }
}

export const Route = createFileRoute("/hub")({
  component: HubPage,
  validateSearch: (search: Record<string, unknown>): { user?: string } => ({
    user: typeof search.user === "string" && validLogin(search.user) ? search.user.trim() : undefined,
  }),
});

function HubPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const login = search.user ?? remembered();
  const [typed, setTyped] = useState(login ?? "");

  useEffect(() => {
    if (login) remember(login);
  }, [login]);

  function open(event: React.FormEvent) {
    event.preventDefault();
    const name = typed.trim().replace(/^@/, "");
    if (validLogin(name)) void navigate({ to: "/hub", search: { user: name } });
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      {!login && (
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Your GitHub stars, four ways</h1>
          <p className="text-muted-foreground">Type a GitHub username. No sign-in.</p>
        </div>
      )}
      <form onSubmit={open} className="flex gap-2">
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="GitHub username" aria-label="GitHub username" autoCapitalize="off" autoComplete="off" spellCheck={false} className="h-11 text-base" />
        <Button type="submit" className="h-11" disabled={!validLogin(typed.trim().replace(/^@/, ""))}>{login ? "Open" : "Open my hub"}</Button>
      </form>
      {login && <Hub key={login.toLowerCase()} login={login} />}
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

      <div className="grid gap-3 md:grid-cols-2">
        <Room title={`${year.state === "ok" ? year.value.stats.year : ""} Wrapped`.trim()} actions={<a className="hub-button hub-go" href={`/wrapped/${login}`}>See my year →</a>}>
          {!wrappedDrawn && <Waiting height="h-44" line="Counting your year" />}
          <img src={`${CARD_ORIGIN}/api/card/wrapped.svg?user=${encodeURIComponent(login)}`} alt={`${login}'s year in GitHub stars`} onLoad={() => setWrappedDrawn(true)} className={wrappedDrawn ? "hub-in w-full rounded-lg" : "hidden"} />
        </Room>

        <Room title="Play" actions={<><Link className="hub-button hub-go" to="/run" search={{ me: login }}>Play a run</Link><Link className="hub-button" to="/battle" search={{ a: login }}>Battle a friend</Link></>}>
          {player.state === "reading" && <Waiting height="h-28" line="Dealing your cards" />}
          {player.state === "failed" && <p className="text-sm text-muted-foreground">Your cards couldn't be read. Play still works.</p>}
          {strongest.length > 0 && (
            <div className="hub-in space-y-2">
              <div className="grid grid-cols-3 gap-2">
                {strongest.map((card) => (
                  <div key={card.fullName} className="min-w-0 rounded-lg bg-muted/40 p-2.5">
                    {card.avatarUrl && <img src={card.avatarUrl} alt="" className="mb-1.5 size-9 rounded-md" />}
                    <p className="truncate text-sm font-semibold">{card.fullName.split("/")[1]}</p>
                    <p className="text-xs text-muted-foreground">Lv {card.level} · {card.type}</p>
                  </div>
                ))}
              </div>
              <p className="text-sm text-muted-foreground">{team.length} cards from your stars</p>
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
              {lists.value.lists.length === 0 && <p className="text-sm text-muted-foreground">No Lists yet. Stard suggests some from your stars.</p>}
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
    </>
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
