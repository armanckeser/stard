import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { DeadRepoRow } from "@/components/dead-repo-row";
import { CopyButton } from "@/components/copy-button";
import { ShareSheet, PostOnX } from "@/components/share-buttons";
import { StarStard } from "@/components/star-stard";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readDeadStars, type DeadStars, type StarredRepo } from "@/lib/dead-stars";
import { countEvent } from "@/lib/events";
import { CARD_ORIGIN, validLogin } from "@/lib/published-list";
import { saveLogin, savedLogin, sameLogin } from "@/lib/visitor";
import { pageHead } from "@/lib/page-heads";

// The dead stars checker: type a username, see which starred repos were archived and what to use now.

const EXAMPLES = ["sindresorhus", "antfu", "gaearon"];
const FIRST_ROWS = 10;
const NUMBER = new Intl.NumberFormat("en-US");

export const Route = createFileRoute("/dead")({
  head: () => pageHead("/dead"),
  component: DeadPage,
  validateSearch: (search: Record<string, unknown>): { user?: string } => ({
    user: typeof search.user === "string" && validLogin(search.user) ? search.user.trim() : undefined,
  }),
});

function DeadPage() {
  const { user } = Route.useSearch();
  const navigate = useNavigate();
  const [typed, setTyped] = useState(user ?? savedLogin() ?? "");
  const name = typed.trim().replace(/^@/, "");

  function go(login: string) {
    setTyped(login);
    void navigate({ to: "/dead", search: { user: login } });
  }

  return (
    <div className={`mx-auto max-w-4xl space-y-6 ${user ? "" : "flex min-h-[70dvh] flex-col justify-center"}`}>
      <div className="space-y-2 text-center">
        <h1 className={`font-display font-bold tracking-tight ${user ? "text-xl" : "text-3xl sm:text-4xl"}`}>Find the dead repos in your GitHub stars</h1>
        {!user && <p className="mx-auto max-w-md text-muted-foreground">See which starred repos were archived, and what to use now.</p>}
      </div>
      <form
        className="mx-auto flex w-full max-w-xl gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!validLogin(name)) return;
          saveLogin(name);
          go(name);
        }}
      >
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Your GitHub username" aria-label="GitHub username" autoCapitalize="off" autoComplete="off" spellCheck={false} className="h-12 text-base" />
        <Button type="submit" className="h-12 px-5" disabled={!validLogin(name)}>Check</Button>
      </form>
      {!user && (
        <p className="text-center text-sm text-muted-foreground">
          No sign-in. Or try{" "}
          {EXAMPLES.map((example, i) => (
            <span key={example}>
              <button type="button" className="font-medium text-foreground underline-offset-4 hover:underline" onClick={() => go(example)}>{example}</button>
              {i < EXAMPLES.length - 1 ? ", " : ""}
            </span>
          ))}
        </p>
      )}
      {user && <Results key={user.toLowerCase()} login={user} />}
    </div>
  );
}

function Results({ login }: { login: string }) {
  const [result, setResult] = useState<DeadStars | string | null>(null);
  useEffect(() => {
    let live = true;
    readDeadStars(login).then(
      (found) => {
        if (!live) return;
        setResult(found);
        countEvent("dead_checked");
      },
      (error: unknown) => live && setResult(error instanceof Error ? error.message : "GitHub didn't answer. Try again in a minute."),
    );
    return () => {
      live = false;
    };
  }, [login]);

  if (result === null) {
    return (
      <div role="status">
        <div className="hub-wait h-40 rounded-xl" />
        <p className="mt-2 text-center text-sm text-muted-foreground">Checking {login}'s stars…</p>
      </div>
    );
  }
  if (typeof result === "string") return <p role="alert" className="text-center text-destructive">{result}</p>;

  const { read, more, archived, quiet } = result;
  const alive = read - archived.length - quiet.length;
  const percent = Math.round((archived.length / read) * 100);
  const url = `${CARD_ORIGIN}/dead?user=${encodeURIComponent(login)}`;
  const whose = sameLogin(savedLogin(), login) ? "my" : `${login}'s`;
  const text = `${NUMBER.format(archived.length)} of ${whose} GitHub stars are dead repos. Check yours:`;
  const which = more ? `${login}'s oldest ${NUMBER.format(read)} stars` : `${login}'s ${NUMBER.format(read)} stars`;

  return (
    <>
      <section className="hub-in space-y-4 rounded-xl border bg-card p-5 text-center">
        <p>
          <span className="block font-display text-6xl font-bold">{NUMBER.format(archived.length)}</span>
          <span className="text-muted-foreground">
            {archived.length === 0 ? `dead repos in ${which}. All clear.` : `dead ${archived.length === 1 ? "repo" : "repos"} in ${which} (${percent < 1 ? "under 1" : percent}%)`}
          </span>
        </p>
        <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
          <div className="bg-destructive" style={{ flexGrow: archived.length }} />
          <div className="bg-(--chart-amber)" style={{ flexGrow: quiet.length }} />
          <div className="bg-primary" style={{ flexGrow: alive }} />
        </div>
        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm">
          <Key color="bg-destructive" label="archived" count={archived.length} />
          <Key color="bg-(--chart-amber)" label="no push in 2 years" count={quiet.length} />
          <Key color="bg-primary" label="alive" count={alive} />
        </ul>
        {archived.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <ShareSheet text={text} url={url} className={buttonVariants({ variant: "outline", size: "sm" })} />
            <PostOnX text={text} url={url} className={buttonVariants({ variant: "outline", size: "sm" })} />
            <CopyButton text={url} label="Copy link" />
          </div>
        )}
      </section>

      {archived.length > 0 && <RepoList title="Archived" note="Closed by their owners: no more fixes or releases on GitHub. A few moved to another site." repos={archived} />}
      {quiet.length > 0 && <RepoList title="No push in 2 years" note="Small finished tools can live here too, so check before you unstar." repos={quiet} />}

      <section className="space-y-3 rounded-xl border bg-card p-5 text-center">
        <h2 className="font-display text-xl font-bold">Clear them out in bulk</h2>
        <p className="text-sm text-muted-foreground">Stard runs on your machine: unstar the dead repos, and sort the rest into Lists. Free and open source.</p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <code className="rounded-md bg-muted px-3 py-2 text-sm">npx github-stars-organizer</code>
          <CopyButton text="npx github-stars-organizer" label="Copy" />
        </div>
        <StarStard />
      </section>
    </>
  );
}

function Key({ color, label, count }: { color: string; label: string; count: number }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={`size-2.5 rounded-full ${color}`} aria-hidden />
      <b>{NUMBER.format(count)}</b> <span className="text-muted-foreground">{label}</span>
    </li>
  );
}

function RepoList({ title, note, repos }: { title: string; note: string; repos: StarredRepo[] }) {
  const [all, setAll] = useState(false);
  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-display text-xl font-bold">{title} <span className="text-muted-foreground">{NUMBER.format(repos.length)}</span></h2>
        <p className="text-sm text-muted-foreground">{note}</p>
      </div>
      <ul className="space-y-2">
        {(all ? repos : repos.slice(0, FIRST_ROWS)).map((repo) => <DeadRepoRow key={repo.id} repo={repo} />)}
      </ul>
      {!all && repos.length > FIRST_ROWS && <Button variant="outline" className="w-full" onClick={() => setAll(true)}>Show all {NUMBER.format(repos.length)}</Button>}
    </section>
  );
}
