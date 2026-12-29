import { useEffect, useMemo, useRef, useState } from "react";
import { drawCurves, type Curve, type Find } from "../../../server/finds";

// Every find as one line, lined up on the day of the star. The few that grew most are named;
// pointing at a line, or at its row below, names that one instead.

const NUMBER = new Intl.NumberFormat("en-US");
const NAMED = { wide: 4, narrow: 2 };
const LABEL_GAP = 38;
const LABEL_WIDTH = 130;

const repoOf = (find: Find) => find.fullName.split("/")[1];
export const timesOf = ({ then, now }: Find) => (now / then >= 10 ? `${NUMBER.format(Math.round(now / then))}×` : `${(now / then).toFixed(1)}×`);

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

/** Labels at the ends of their lines, each moved down until it covers no other. */
function placed(curves: Curve[]) {
  const labels: { curve: Curve; y: number }[] = [];
  for (const curve of [...curves].sort((a, b) => a.end.y - b.end.y)) {
    const beside = labels.filter((label) => Math.abs(label.curve.end.x - curve.end.x) < LABEL_WIDTH);
    labels.push({ curve, y: Math.max(curve.end.y, ...beside.map((label) => label.y + LABEL_GAP)) });
  }
  return labels;
}

export function Curves({ finds, mine, picked, onPick }: { finds: Find[]; mine: boolean; picked: string | null; onPick: (fullName: string | null) => void }) {
  const { ref, width } = useWidth();
  const wide = width >= 640;
  const height = wide ? 540 : 400;
  const box = useMemo(() => ({ left: wide ? 48 : 34, top: 40, right: width - (wide ? 150 : 104), bottom: height - 34 }), [wide, width, height]);
  const { curves, ticks, months, x, y } = useMemo(() => drawCurves(finds, box), [finds, box]);

  const most = [...curves].sort((a, b) => b.find.now / b.find.then - a.find.now / a.find.then).slice(0, wide ? NAMED.wide : NAMED.narrow);
  const shown = picked ? curves.filter((curve) => curve.find.fullName === picked) : most;

  // The line nearest the pointer, among those that reach its day.
  function nearest(event: React.PointerEvent<SVGSVGElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const at = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    let best: { name: string; far: number } | null = null;
    for (const { find, after } of curves) {
      for (const point of after.split(" ")) {
        const [px, py] = point.split(",").map(Number);
        const far = Math.hypot((px - at.x) / 2, py - at.y);
        if (far < 28 && (!best || far < best.far)) best = { name: find.fullName, far };
      }
    }
    onPick(best?.name ?? null);
  }

  return (
    <div ref={ref} style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`${finds.length} repos, each a line that starts at 1 on the day of the star and climbs as the repo gained stars. The numbers are in the list below.`} className="finds-curves block" onPointerMove={nearest} onPointerLeave={() => onPick(null)}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className="stroke-border" />
              <text x={box.left - 8} y={y(tick) + 4} textAnchor="end" className="fill-muted-foreground text-xs">{NUMBER.format(tick)}×</text>
            </g>
          ))}
          {months.filter((month) => wide || month % 4 === 0).map((month) => (
            <text key={month} x={x(month * 30)} y={height - 8} textAnchor="middle" className="fill-muted-foreground text-xs">{month} mo</text>
          ))}
          {curves.map(({ find, before, after }) => (
            <g key={find.fullName} fill="none" strokeLinejoin="round">
              <polyline points={before} className="stroke-muted-foreground" strokeWidth={1} opacity={0.35} />
              <polyline points={after} pathLength={1} className="finds-line stroke-primary" strokeWidth={1.25} opacity={picked ? 0.2 : 0.45} />
            </g>
          ))}
          {shown.map(({ find, before, after }) => (
            <g key={find.fullName} fill="none" strokeLinejoin="round">
              <polyline points={before} className="stroke-foreground/60" strokeWidth={2} />
              <polyline points={after} pathLength={1} className={`${picked ? "" : "finds-line"} stroke-primary`} strokeWidth={3.5} />
            </g>
          ))}
          <line x1={x(0)} x2={x(0)} y1={26} y2={box.bottom} stroke="var(--you)" strokeWidth={2} />
          <rect x={x(0) - 58} y={2} width={116} height={26} rx={6} fill="var(--you)" />
          <text x={x(0)} y={20} textAnchor="middle" className="fill-[#171307] text-[13px] font-bold">{mine ? "You starred it" : "Starred"}</text>
          {placed(shown).map(({ curve: { find, end }, y: labelY }) => (
            <g key={find.fullName} className={picked ? undefined : "finds-label"}>
              <circle cx={end.x} cy={end.y} r={4.5} className="fill-primary" />
              <text x={end.x + 10} y={labelY} className="fill-foreground stroke-background text-sm font-bold [paint-order:stroke] [stroke-width:4px]">{wide ? repoOf(find) : repoOf(find).slice(0, 11)} {timesOf(find)}</text>
              <text x={end.x + 10} y={labelY + 16} className="fill-muted-foreground stroke-background text-xs [paint-order:stroke] [stroke-width:4px]">{NUMBER.format(find.then)} → {NUMBER.format(find.now)}</text>
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}
