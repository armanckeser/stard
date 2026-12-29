import { lazy, Suspense } from "react";
import type { Player } from "@/lib/run";
import type { Read } from "@/lib/use-read";
import { defaultLook } from "../../../server/character";

const Lineup3D = lazy(() => import("@/components/battle/lineup3d"));

export const strongestOf = (player: Read<Player>) => (player.state === "ok" ? [...player.value.team].sort((a, b) => b.level - a.level).slice(0, 3) : []);

/** Someone's character on the board with their three strongest creatures. The character is drawn from the username at once, then dressed in the look from their profile README. */
export function LineupScene({ login, player, className }: { login: string; player: Read<Player>; className: string }) {
  return (
    <div className={`relative overflow-hidden bg-[#080b0f] ${className}`}>
      <Suspense fallback={null}>
        <Lineup3D look={player.state === "ok" ? player.value.character.look : defaultLook(login)} cards={strongestOf(player)} />
      </Suspense>
      {player.state === "reading" && <p className="absolute inset-x-0 bottom-2 text-center text-xs text-white/70">Dealing your cards…</p>}
      {player.state === "failed" && <p className="absolute inset-x-0 bottom-2 text-center text-xs text-white/70">Your cards couldn't be read. Play still works.</p>}
    </div>
  );
}
