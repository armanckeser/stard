import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Crowd } from "@/components/early/crowd";
import { Curves } from "@/components/early/curves";
import { PostOnX, ShareSheet } from "@/components/share-buttons";
import { buttonVariants } from "@/components/ui/button";
import { UsernameForm } from "@/components/username-form";
import { DEMO } from "@/lib/demo";
import { earlyLink, readEarlyFinds, type EarlyFinds } from "@/lib/early-finds";
import { validLogin } from "@/lib/published-list";
import { sameLogin, savedLogin } from "@/lib/visitor";
import { isEarly } from "../../server/early-finds";

// Early finds: the young repos someone starred this year, lined up on the day they starred them.

export const Route = createFileRoute("/early")({
  component: EarlyPage,
  validateSearch: (search: Record<string, unknown>): { user?: string } => ({
    user: typeof search.user === "string" && validLogin(search.user) ? search.user.trim() : undefined,
  }),
});

const NUMBER = new Intl.NumberFormat("en-US");

function EarlyPage() {
  const { user } = Route.useSearch();
  const navigate = useNavigate();
  const pick = (login: string) => void navigate({ to: "/early", search: { user: login } });
  // Only the demo reads at once: from your own copy, a username leaves for the public site when you ask for it.
  const login = user ?? (DEMO ? savedLogin() : undefined);

  if (login) return <Results key={login.toLowerCase()} login={login} onPick={pick} />;
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-xl flex-col justify-center gap-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">What did you star before everyone else?</h1>
        <p className="text-muted-foreground">The young repos you starred this year, and how many people came after you.</p>
      </div>
      <UsernameForm action="Show me" examples onPick={pick} />
    </div>
  );
}

function Results({ login, onPick }: { login: string; onPick: (login: string) => void }) {
  const [result, setResult] = useState<EarlyFinds | string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    readEarlyFinds(login).then(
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
  const early = finds.filter(isEarly).length;
  const mine = sameLogin(savedLogin(), login);
  const [who, starred] = mine ? ["You were", "you starred"] : [`${login} was`, `${login} starred`];
  const best = finds[0];
  const url = earlyLink(login);
  const text = `${mine ? "I was" : `${login} was`} early to ${early} of ${finds.length} young GitHub repos. ${best.fullName.split("/")[1]} had ${NUMBER.format(best.then)} stars that day and has ${NUMBER.format(best.now)} now. How early are you?`;

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="max-w-2xl space-y-2">
            <h1 className="font-display text-3xl font-bold tracking-tight text-balance sm:text-5xl">{who} early to {early} of {finds.length} repos</h1>
            <p className="text-muted-foreground text-pretty">
              Repos under six months old when {starred} them in {year}, lined up on that day. For {early}, most of the crowd came later.
              {unread > 0 && ` ${unread} more ${unread === 1 ? "is" : "are"} still being read: look again tomorrow.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ShareSheet text={text} url={url} className={buttonVariants({ size: "sm" })} />
            <PostOnX text={text} url={url} className={buttonVariants({ variant: "outline", size: "sm" })} />
            <CopyButton text={url} label="Copy link" />
          </div>
        </div>
        <Curves finds={finds} picked={picked} onPick={setPicked} />
      </div>
      <Crowd finds={finds} picked={picked} onPick={setPicked} />
      <section className="max-w-xl space-y-3 border-t pt-6">
        <h2 className="font-display text-2xl font-bold">{mine ? "Look up someone else" : "How early are you?"}</h2>
        <UsernameForm action="Show me" other={mine} onPick={onPick} />
      </section>
    </div>
  );
}
