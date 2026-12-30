import { createFileRoute, Link } from "@tanstack/react-router";
import { Play, Swords } from "lucide-react";
import { LineupScene } from "@/components/battle/lineup-scene";
import { buttonVariants } from "@/components/ui/button";
import { fetchPlayer, type Player } from "@/lib/run";
import { useRead } from "@/lib/use-read";
import { drawnScreen, useSavedLogin } from "@/lib/drawn";
import { pageHead } from "@/lib/page-heads";

// Where Play in the navigation leads: your character and creatures on the board, and the two games.

export const Route = createFileRoute("/play")({ ssr: true, head: () => pageHead("/play"), component: drawnScreen(PlayPage) });

// Someone Stard has met, until the visitor types a name.
const EXAMPLE = "sindresorhus";

function PlayPage() {
  const login = useSavedLogin();
  return <PlayAs key={login} login={login} />;
}

function PlayAs({ login }: { login: string | undefined }) {
  const shown = login ?? EXAMPLE;
  const player = useRead<Player>(() => fetchPlayer(shown));
  return (
    <div className="flex min-h-full flex-col gap-4">
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Play your stars</h1>
      <LineupScene login={shown} player={player} className="min-h-72 flex-1 rounded-2xl" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/run" search={login ? { me: login } : {}} className={`${buttonVariants()} h-14 text-base`}><Play className="size-5 fill-current" /> Play</Link>
        <Link to="/battle" search={login ? { a: login } : {}} className={`${buttonVariants({ variant: "outline" })} h-14 text-base`}><Swords className="size-5" /> Battle a friend</Link>
      </div>
    </div>
  );
}
