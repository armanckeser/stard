import { createFileRoute, Link } from "@tanstack/react-router";
import { Gamepad2, Swords } from "lucide-react";
import { LineupScene } from "@/components/battle/lineup-scene";
import { buttonVariants } from "@/components/ui/button";
import { fetchPlayer, type Player } from "@/lib/run";
import { useRead } from "@/lib/use-read";
import { savedLogin } from "@/lib/visitor";

// Where Play in the navigation leads: your character and creatures on the board, and the two
// games, before one of them takes the whole screen.

export const Route = createFileRoute("/play")({ component: PlayPage });

// Someone Stard has met, until the visitor types a name.
const EXAMPLE = "sindresorhus";

function PlayPage() {
  const login = savedLogin();
  const shown = login ?? EXAMPLE;
  const player = useRead<Player>(() => fetchPlayer(shown));
  return (
    <div className="flex min-h-[calc(100%-3.75rem)] flex-col gap-4 md:min-h-full">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Play</h1>
        <p className="text-sm text-muted-foreground">Every repo you starred is a card. {login ? "These are your strongest three." : `These are ${EXAMPLE}'s strongest three.`}</p>
      </div>
      <LineupScene login={shown} player={player} className="min-h-72 flex-1 rounded-2xl" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/run" search={login ? { me: login } : {}} className={`${buttonVariants()} h-14 text-base`}><Gamepad2 className="size-5" /> Play a run</Link>
        <Link to="/battle" search={login ? { a: login } : {}} className={`${buttonVariants({ variant: "outline" })} h-14 text-base`}><Swords className="size-5" /> Battle a friend</Link>
      </div>
    </div>
  );
}
