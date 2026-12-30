import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validLogin } from "@/lib/published-list";
import { useTypedEarly } from "@/components/username-form";
import { drawnScreen, useOnceLive, useSavedLogin } from "@/lib/drawn";
import { saveLogin } from "@/lib/visitor";
import { pageHead } from "@/lib/page-heads";

// The dead stars checker: type a username, see which starred repos were archived and what to use now.

const EXAMPLES = ["sindresorhus", "antfu", "gaearon"];

// The hand-picked replacements are most of its weight, so it loads when someone asks.
const DeadReport = lazy(() => import("@/components/dead-report"));

export const Route = createFileRoute("/dead")({
  ssr: true,
  head: () => pageHead("/dead"),
  component: drawnScreen(DeadPage),
  validateSearch: (search: Record<string, unknown>): { user?: string } => ({
    user: typeof search.user === "string" && validLogin(search.user) ? search.user.trim() : undefined,
  }),
});

function DeadPage() {
  const { user } = useOnceLive(Route.useSearch(), {});
  const saved = useSavedLogin();
  const navigate = useNavigate();
  const [edited, setTyped] = useState<string | null>(null);
  const input = useTypedEarly(setTyped);
  const typed = edited ?? user ?? saved ?? "";
  const name = typed.trim().replace(/^@/, "");

  function go(login: string) {
    setTyped(login);
    void navigate({ to: "/dead", search: { user: login } });
  }

  return (
    <div className={`mx-auto max-w-4xl space-y-6 ${user ? "" : "flex min-h-[70dvh] flex-col justify-center"}`}>
      <div className="text-center">
        <h1 className={`font-display font-bold tracking-tight ${user ? "text-xl" : "text-3xl sm:text-4xl"}`}>Find the dead repos in your GitHub stars</h1>
      </div>
      <form
        action="/dead"
        data-own-name=""
        className="mx-auto flex w-full max-w-xl gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!validLogin(name)) return input.current?.focus();
          saveLogin(name);
          go(name);
        }}
      >
        <Input ref={input} name="user" required value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Your GitHub username" aria-label="GitHub username" autoCapitalize="off" autoComplete="off" spellCheck={false} className="h-12 text-base" />
        <Button type="submit" className="h-12 px-5">Check</Button>
      </form>
      {!user && (
        <p className="text-center text-sm">
          Try{" "}
          {EXAMPLES.map((example, i) => (
            <span key={example}>
              <Link to="/dead" search={{ user: example }} onClick={() => setTyped(example)} className="font-medium text-foreground underline-offset-4 hover:underline">{example}</Link>
              {i < EXAMPLES.length - 1 ? ", " : ""}
            </span>
          ))}
        </p>
      )}
      {user && <Suspense fallback={<div className="hub-wait h-40 rounded-xl" />}><DeadReport key={user.toLowerCase()} login={user} /></Suspense>}
    </div>
  );
}
