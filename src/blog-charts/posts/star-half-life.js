// The charts in /blog/star-half-life/, drawn from its data.json.
import { line, histogram, strip, hbars, table, fmt, med } from "../blog.js";
export function draw(d, open) {
  const R = d.repos;
  const pct = v => Math.round(v * 100) + "%";
  const gh = open;

  const curve = document.getElementById("curve");
  line(curve, d.curve.map(c => [c[0], c[1]]), {
    x: v => v === 0 ? "peak" : (v > 0 ? "+" : "") + v + "d", y: pct,
    tip: p => `day ${p[0] > 0 ? "+" : ""}${p[0]} · <b>${pct(p[1])}</b> of peak`,
    marks: [{ x: 6, text: "+6 days: 42%" }, { x: 30, text: "+30 days: 13%", dy: -10 }],
  });
  table(curve, ["Day", "Median share of peak", "Repos"], d.curve.map(c => [c[0], pct(c[1]), c[2]]));

  const B = [["≤3 days", 0, 3], ["4–7", 4, 7], ["8–14", 8, 14], ["15–30", 15, 30], ["31+", 31, 999], ["not yet", null]];
  const bins = B.map(([label, lo, hi]) => ({ label, a: lo === 4, repos: R.filter(r => lo === null ? r.half === null : r.half !== null && r.half >= lo && r.half <= hi) }));
  const hl = document.getElementById("half");
  histogram(hl, bins, { pick: 1, line: r => `${fmt(r.s)} stars · peak ${fmt(r.peak)}/day on ${r.peakDate}` + (r.half === null ? "" : ` · halved in ${r.half}d`) });
  table(hl, ["Days to halve", "Repos", "Median stars"], bins.map(b => [b.label, b.repos.length, med(b.repos.map(r => r.s))]));

  const G = [["≤3 days", 0, 3], ["4–7 days", 4, 7], ["8–14 days", 8, 14], ["15+ days", 15, 999]];
  const rows = G.map(([label, lo, hi], i) => ({ label, a: i === 3, repos: R.filter(r => r.half !== null && r.half >= lo && r.half <= hi) }));
  const sz = document.getElementById("size");
  strip(sz, rows, { domain: [10000, 500000], log: true, ticks: [10000, 20000, 50000, 100000, 200000, 500000], value: r => r.s,
    tip: r => `${r.r}<br><b>${fmt(r.s)}</b> stars · halved in ${r.half}d`, onPick: r => gh(r.r) });
  table(sz, ["Days to halve", "Repos", "Median stars"], rows.map(r => [r.label, r.repos.length, med(r.repos.map(x => x.s))]));

  const top = R.filter(r => r.half !== null).sort((a, b) => b.half - a.half || b.s - a.s).slice(0, 10);
  const sl = document.getElementById("slow");
  hbars(sl, top.map(r => ({ label: r.r, v: r.half, a: ["rtk-ai/rtk", "yetone/magpie", "herdrdev/herdr"].includes(r.r), tip: () => `${r.r}<br><b>${fmt(r.s)}</b> stars · peak ${fmt(r.peak)}/day`, repo: r })),
    { valueFmt: v => v + "d", onPick: row => gh(row.repo.r) });
  table(sl, ["Repo", "Days to halve", "Peak stars/day", "Stars"], top.map(r => [r.r, r.half, r.peak, r.s]));
}
