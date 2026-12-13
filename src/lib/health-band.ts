export const HEALTH_BANDS = [
  { id: "healthy", label: "Healthy", note: "7 and up", min: 7, color: "bg-primary" },
  { id: "okay", label: "Okay", note: "4 to 6.9", min: 4, color: "bg-(--chart-amber)" },
  { id: "poor", label: "Poor", note: "under 4", min: -Infinity, color: "bg-destructive" },
] as const;

export function healthBand(score: number) {
  return HEALTH_BANDS.find((band) => score >= band.min)!;
}
