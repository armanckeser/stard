import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Crowd } from "@/components/finds/crowd";
import { Curves } from "@/components/finds/curves";
import { PostOnX, ShareSheet } from "@/components/share-buttons";
import { buttonVariants } from "@/components/ui/button";
import { UsernameForm } from "@/components/username-form";
import { DEMO } from "@/lib/demo";
import { findsLink, readFinds, type Finds } from "@/lib/finds";
import { validLogin } from "@/lib/published-list";
import { sameLogin, savedLogin } from "@/lib/visitor";
import { isAhead } from "../../server/finds";
import { findsWords } from "../../server/previews";
import { pageHead } from "@/lib/page-heads";

// Early finds: the young repos someone starred before most people did, lined up on the day of the star.

export const Route = createFileRoute("/finds")({
  head: ({ match }) => pageHead("/finds", match.search.user && findsWords(match.search.user).title),
  component: FindsPage,
  validateSearch: (search: Record<string, unknown>): { user?: string } => ({
    user: typeof search.user === "string" && validLogin(search.user) ? search.user.trim() : undefined,
  }),
});

const NUMBER = new Intl.NumberFormat("en-US");

function FindsPage() {
  const { user } = Route.useSearch();
  const navigate = useNavigate();
  const pick = (login: string) => void navigate({ to: "/finds", search: { user: login } });
  // Only the demo reads at once: from your own copy, a username leaves for the public site when you ask for it.
  const login = user ?? (DEMO ? savedLogin() : undefined);

  if (login) return <Results key={login.toLowerCase()} login={login} onPick={pick} />;
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-xl flex-col justify-center gap-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">See your early finds</h1>
        <p className="text-muted-foreground">The repos you starred this year before most people did, and how each one grew after.</p>
      </div>
      <UsernameForm action="Show me" examples onPick={pick} />
    </div>
  );
}

function Results({ login, onPick }: { login: string; onPick: (login: string) => void }) {
  const [result, setResult] = useState<Finds | string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    readFinds(login).then(
      (found) => live && setResult(found),
      (error: unknown) => live && setResult(error instanceof Error ? error.message : "GitHub didn't answer. Try again in a minute."),
    );
    return () => {
      live = false;
    };
  }, [login]);

  if (result === null) {
    return (
      <div role="status" className="space-y-3">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">Reading {login}'s stars</h1>
        <p className="text-muted-foreground">And how each repo grew since. The first time takes a few seconds.</p>
        <div className="hub-wait h-96 rounded-xl" />
      </div>
    );
  }
  if (typeof result === "string" || result.finds.length === 0) {
    return (
      <div className="mx-auto flex min-h-[70dvh] max-w-xl flex-col justify-center gap-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-balance">{typeof result === "string" ? result : `${login} starred no young repo that took off in ${result.year}.`}</h1>
        <UsernameForm action="Show me" examples onPick={onPick} />
      </div>
    );
  }

  const { finds, year, unread } = result;
  const ahead = finds.filter(isAhead).length;
  const mine = sameLogin(savedLogin(), login);
  const who = mine ? "you" : login;
  const best = finds[0];
  const url = findsLink(login);
  const text = `${best.fullName.split("/")[1]} had ${NUMBER.format(best.then)} stars when ${mine ? "I" : login} starred it. It has ${NUMBER.format(best.now)} now. ${mine ? "My" : `${login}'s`} early finds:`;

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="max-w-2xl space-y-2">
            <h1 className="font-display text-3xl font-bold tracking-tight text-balance sm:text-5xl">{headline(mine ? "Your" : `${login}'s`, ahead, year)}</h1>
            <p className="text-muted-foreground text-pretty">
              {ahead} of the {finds.length} repos {who} starred in {year}, while they were under six months old, got most of their stars later.
              {unread > 0 && ` ${unread} more ${unread === 1 ? "is" : "are"} still being read: look again tomorrow.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ShareSheet text={text} url={url} className={buttonVariants({ size: "sm" })} />
            <PostOnX text={text} url={url} className={buttonVariants({ variant: "outline", size: "sm" })} />
            <CopyButton text={url} label="Copy link" />
          </div>
        </div>
        <Curves finds={finds} mine={mine} picked={picked} onPick={setPicked} />
      </div>
      <Crowd finds={finds} who={who} picked={picked} onPick={setPicked} />
      <section className="max-w-xl space-y-3 border-t pt-6">
        <h2 className="font-display text-2xl font-bold">{mine ? "Look up someone else" : "See your early finds"}</h2>
        <UsernameForm action="Show me" other={savedLogin() !== undefined} onPick={onPick} />
      </section>
    </div>
  );
}

function headline(whose: string, ahead: number, year: number): string {
  if (ahead === 0) return `No early finds in ${year} yet`;
  return `${whose} ${ahead} early ${ahead === 1 ? "find" : "finds"}`;
}
