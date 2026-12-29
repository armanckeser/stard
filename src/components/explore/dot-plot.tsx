import { useMemo, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { useMediaQuery } from "@/hooks/use-media-query";

// Repos as dots at places the caller worked out. Dots that look alike are drawn as one path, so
// several thousand stay smooth; the pointer, a finger or the arrow keys pick the nearest one, and a
// second tap, a click or Enter opens it.

export type Dot<T> = { repo: T; x: number; y: number; radius: number; color: string; hollow?: boolean; faded?: boolean };

const REACH = 24;
const TIP_WIDTH = 250;

const circle = (x: number, y: number, r: number) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0`;

const ringWidth = (radius: number) => Math.max(1.2, radius * 0.36);
const drawnRadius = ({ radius, hollow }: Pick<Dot<unknown>, "radius" | "hollow">) => (hollow ? radius - ringWidth(radius) / 2 : radius);

function drawTogether<T>(dots: Dot<T>[]) {
  const paths = new Map<string, { path: string[]; color: string; hollow: boolean; faded: boolean; radius: number }>();
  for (const dot of dots) {
    const { color, hollow = false, faded = false, radius } = dot;
    const key = `${color} ${hollow} ${faded} ${radius}`;
    const found = paths.get(key) ?? { path: [], color, hollow, faded, radius };
    found.path.push(circle(dot.x, dot.y, drawnRadius(dot)));
    paths.set(key, found);
  }
  // Faded ones lie under the rest.
  return [...paths].sort(([, a], [, b]) => Number(b.faded) - Number(a.faded));
}

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** The next dot in a direction: near along it first, and off to the side as little as possible. */
function toward<T>(dots: Dot<T>[], from: Dot<T>, [dx, dy]: [number, number]): Dot<T> | null {
  let best: { dot: Dot<T>; far: number } | null = null;
  for (const dot of dots) {
    const [x, y] = [dot.x - from.x, dot.y - from.y];
    const along = x * dx + y * dy;
    if (along < 0.5) continue;
    const far = along + 3 * Math.abs(x * dy + y * dx);
    if (!best || far < best.far) best = { dot, far };
  }
  return best?.dot ?? null;
}

type Props<T> = {
  dots: Dot<T>[];
  width: number;
  height: number;
  /** What the picture shows, for someone who can't see it. */
  label: string;
  nameOf: (repo: T) => string;
  factsOf: (repo: T) => string;
  onOpen: (repo: T) => void;
  /** Axes, under the dots. */
  children?: ReactNode;
  /** Names, over the dots. */
  above?: ReactNode;
};

export function DotPlot<T extends { id: string }>({ dots, width, height, label, nameOf, factsOf, onOpen, children, above }: Props<T>) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  // A finger has no hover: the first tap names the repo and the card it shows is what opens it.
  const touch = useMediaQuery("(pointer: coarse)");
  const paths = useMemo(() => drawTogether(dots), [dots]);
  const lit = useMemo(() => dots.filter((dot) => !dot.faded), [dots]);
  const picked = pickedId === null ? undefined : lit.find((dot) => dot.repo.id === pickedId);

  function nearest(event: MouseEvent<SVGSVGElement>): Dot<T> | null {
    const bounds = event.currentTarget.getBoundingClientRect();
    const [x, y] = [event.clientX - bounds.left, event.clientY - bounds.top];
    let best: { dot: Dot<T>; far: number } | null = null;
    for (const dot of lit) {
      const far = Math.hypot(dot.x - x, dot.y - y);
      if (far < REACH && (!best || far < best.far)) best = { dot, far };
    }
    return best?.dot ?? null;
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter" && picked) {
      event.preventDefault();
      onOpen(picked.repo);
      return;
    }
    if (event.key === "Escape") setPickedId(null);
    const arrow = ARROWS[event.key];
    if (!arrow || lit.length === 0) return;
    event.preventDefault();
    const next = picked ? toward(lit, picked, arrow) : lit[lit.length - 1];
    if (next) setPickedId(next.repo.id);
  }

  const below = picked !== undefined && picked.y < 84;
  const tip = picked && (
    <>
      <span className="block truncate font-bold">{nameOf(picked.repo)}</span>
      <span className="block text-muted-foreground">{factsOf(picked.repo)}</span>
      {touch && <span className="mt-1 block font-medium text-primary">Open</span>}
    </>
  );
  const tipStyle = picked && {
    width: Math.min(TIP_WIDTH, width),
    left: Math.max(0, Math.min(width - Math.min(TIP_WIDTH, width), picked.x - TIP_WIDTH / 2)),
    top: picked.y + (below ? 14 : -14),
    transform: below ? undefined : "translateY(-100%)",
  };
  const tipClass = "absolute z-10 rounded-lg bg-popover px-3 py-2 text-left text-sm shadow-lg shadow-black/50 ring-1 ring-white/10";

  return (
    <div
      role="application"
      tabIndex={0}
      aria-label={`${label} Arrow keys move from repo to repo and Enter opens one.`}
      className="relative rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-8 focus-visible:ring-offset-background"
      style={{ width, height }}
      onKeyDown={onKeyDown}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setPickedId(null)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setPickedId(null)}
    >
      <svg
        width={width}
        height={height}
        aria-hidden="true"
        className={`block overflow-visible ${picked ? "cursor-pointer" : ""}`}
        onPointerMove={(event) => event.pointerType === "mouse" && setPickedId(nearest(event)?.repo.id ?? null)}
        onClick={(event) => {
          const dot = nearest(event);
          if (!touch && dot) onOpen(dot.repo);
          else setPickedId(dot?.repo.id ?? null);
        }}
      >
        {children}
        {paths.map(([key, { path, color, hollow, faded, radius }]) => (
          <path key={key} d={path.join("")} fill={hollow ? "none" : color} stroke={hollow ? color : "none"} strokeWidth={ringWidth(radius)} opacity={faded ? 0.13 : 1} />
        ))}
        {above}
        {picked && <circle cx={picked.x} cy={picked.y} r={picked.radius + 3} fill="none" className="stroke-foreground" strokeWidth={2} />}
      </svg>
      {picked && (touch
        ? <button type="button" className={tipClass} style={tipStyle} onClick={() => onOpen(picked.repo)}>{tip}</button>
        : <div aria-hidden="true" className={`pointer-events-none ${tipClass}`} style={tipStyle}>{tip}</div>)}
      <span aria-live="polite" className="sr-only">{picked && `${nameOf(picked.repo)}, ${factsOf(picked.repo)}`}</span>
    </div>
  );
}
