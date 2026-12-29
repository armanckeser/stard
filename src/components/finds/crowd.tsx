import { useState } from "react";
import { Swatch } from "@/components/explore/swatch";
import { Button } from "@/components/ui/button";
import { share, type Find } from "../../../server/finds";

// One row a find: a hundred people in the order they starred the repo, and where someone stood.

const NUMBER = new Intl.NumberFormat("en-US");
const PEOPLE = 100;
const STEP = 6;
const FIRST_ROWS = 10;

function Queue({ find }: { find: Find }) {
  const you = Math.max(1, Math.round((PEOPLE * find.then) / find.now));
  const at = (person: number) => (person - 0.5) * STEP;
  return (
    <svg viewBox={`-2 0 ${PEOPLE * STEP + 4} 18`} className="block h-auto w-full" aria-hidden="true">
      {Array.from({ length: PEOPLE }, (_, i) => i + 1).filter((person) => person !== you).map((person) => (
        <circle key={person} cx={at(person)} cy={9} r={2.2} className={person < you ? "fill-muted-foreground/60" : "fill-primary"} />
      ))}
      <circle cx={at(you)} cy={9} r={7} fill="var(--you)" />
    </svg>
  );
}

export function Crowd({ finds, who, picked, onPick }: { finds: Find[]; who: string; picked: string | null; onPick: (fullName: string | null) => void }) {
  const [all, setAll] = useState(false);
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <h2 className="font-display text-2xl font-bold">Ahead of the crowd</h2>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <li className="flex items-center gap-2"><Swatch color="var(--you)" />{who === "you" ? "You" : who}</li>
          <li className="flex items-center gap-2"><Swatch color="var(--primary)" />Starred after {who}</li>
        </ul>
      </div>
      <ol>
        {(all ? finds : finds.slice(0, FIRST_ROWS)).map((find) => (
          <li key={find.fullName} className="border-t">
            <a href={`https://github.com/${find.fullName}`} target="_blank" rel="noopener"
              onPointerEnter={(event) => event.pointerType === "mouse" && onPick(find.fullName)} onPointerLeave={() => onPick(null)} onFocus={() => onPick(find.fullName)} onBlur={() => onPick(null)}
              className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[11rem_minmax(0,1fr)_7.5rem] ${picked === find.fullName ? "bg-accent/50" : ""}`}>
              <b className="truncate text-base">{find.fullName.split("/")[1]}</b>
              <span className="order-last col-span-2 sm:order-none sm:col-span-1"><Queue find={find} /></span>
              <span className="text-right leading-tight">
                <span className="block font-display text-xl font-bold tabular-nums">{(100 * share(find)).toFixed(1)}%</span>
                <span className="text-xs text-muted-foreground tabular-nums">{NUMBER.format(find.then)} → {NUMBER.format(find.now)}</span>
              </span>
              <span className="sr-only">of its stars came after</span>
            </a>
          </li>
        ))}
      </ol>
      {!all && finds.length > FIRST_ROWS && <Button variant="outline" className="w-full" onClick={() => setAll(true)}>Show all {finds.length}</Button>}
    </section>
  );
}
