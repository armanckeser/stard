import { createFileRoute, Link, Navigate, redirect, useNavigate } from "@tanstack/react-router";
import { UsernameForm } from "@/components/username-form";
import { DEMO } from "@/lib/demo";
import { drawnScreen, useSavedLogin } from "@/lib/drawn";
import { savedLogin } from "@/lib/visitor";
import { slideUrl } from "@/lib/wrapped";
import { wrappedTitle } from "../../server/previews";
import { WRAPPED_YEAR } from "../../server/wrapped";
import { pageHead } from "@/lib/page-heads";

// Wrapped: someone's year of stars as slides. This page asks whose; each person's year has an
// address of its own (wrapped_.$login.tsx), where a visitor who has typed their name goes at once.

export const Route = createFileRoute("/wrapped")({
  ssr: true,
  head: () => pageHead("/wrapped", wrappedTitle()),
  beforeLoad: () => {
    // Only the demo reads at once: from your own copy, a username leaves for the public site when you ask for it.
    const login = DEMO ? savedLogin() : undefined;
    if (login) throw redirect({ to: "/wrapped/$login", params: { login }, replace: true });
  },
  component: drawnScreen(AskPage),
});

// A real one, so people see what they get before typing a name.
const EXAMPLE = "armanckeser";

function AskPage() {
  const navigate = useNavigate();
  // A visit that starts here opens the page the build drew, which is past beforeLoad.
  const saved = useSavedLogin();
  if (DEMO && saved) return <Navigate to="/wrapped/$login" params={{ login: saved }} replace />;
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-xl flex-col justify-center gap-6">
      <h1 className="font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">GitHub Wrapped {WRAPPED_YEAR}, for your stars</h1>
      <UsernameForm page="/wrapped" action="See my year" examples onPick={(login) => void navigate({ to: "/wrapped/$login", params: { login } })} />
      {DEMO && (
        <Link to="/wrapped/$login" params={{ login: EXAMPLE }} className="block overflow-hidden rounded-xl bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring">
          <img src={slideUrl("poster", EXAMPLE)} width={1200} height={630} alt={`${EXAMPLE}'s ${WRAPPED_YEAR} in GitHub stars`} className="h-auto w-full" />
        </Link>
      )}
    </div>
  );
}
