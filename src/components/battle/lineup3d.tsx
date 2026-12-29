import { useEffect, useRef } from "react";
import type { Look } from "../../../server/character";
import type { RunFighter } from "../../../server/run/rules";
import { LineupWorld } from "./three/lineup";

/** The character with their strongest creatures (three/lineup.ts). Loaded on demand, since the engine is most of its weight. */
export default function Lineup3D({ look, cards, aside }: { look: Look; cards: RunFighter[]; aside?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const world = useRef<LineupWorld | null>(null);

  useEffect(() => {
    if (!host.current) return;
    try {
      world.current = new LineupWorld(host.current, { reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches, aside });
    } catch {
      return;
    }
    return () => {
      world.current?.dispose();
      world.current = null;
    };
  }, [aside]);

  useEffect(() => {
    world.current?.set(look, cards);
  });

  return <div ref={host} className="absolute inset-0" />;
}
