/** The dot a colour's name stands beside, hollow for a dead repo as in the pictures. */
export function Swatch({ color, hollow = false }: { color: string; hollow?: boolean }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className="size-3 shrink-0">
      <circle cx={6} cy={6} r={hollow ? 4.75 : 5.5} fill={hollow ? "none" : color} stroke={hollow ? color : "none"} strokeWidth={2} />
    </svg>
  );
}
