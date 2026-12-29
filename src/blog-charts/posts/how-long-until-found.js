// The charts in /blog/how-long-until-found/, drawn from its data.json.
import { histogram, dumbbell, scatter, strip, tabs, table, fmt, med } from "../blog.js";
export function draw(d, open) {
  const R = d.repos;
  const gh = open;
  const early = R.filter(r => r.c < "2026-05-01");
  const line = r => `${fmt(r.s)} stars · created ${r.c} · best week ${r.toPeak} days later`;

  const B = [["0–2 days", 0, 2], ["3–14", 3, 14], ["15–60", 15, 60], ["61–180", 61, 180], ["181+", 181, 999]];
  const binsFor = set => B.map(([label, lo, hi]) => ({ label, a: lo > 60, repos: set.filter(r => r.toPeak >= lo && r.toPeak <= hi) }));
  const fd = document.getElementById("found");
  const h = histogram(fd, binsFor(early), { pick: 3, line });
  const KINDS = { All: null, Skill: "Skill", "AI tool": "AI tool", MCP: "MCP", List: "List", Other: "Other" };
  tabs(fd, Object.keys(KINDS), k => h.set(binsFor(early.filter(r => !KINDS[k] || r.type === KINDS[k]))));
  table(fd, ["Days to best week", "All", "Skill", "AI tool", "MCP", "List", "Other"],
    B.map(([label, lo, hi]) => [label, ...Object.values(KINDS).map(t => early.filter(r => (!t || r.type === t) && r.toPeak >= lo && r.toPeak <= hi).length)]));

  const day = s => (Date.parse(s) - Date.parse("2026-01-01")) / 864e5;
  const iso = n => new Date(Date.parse("2026-01-01") + n * 864e5).toISOString().slice(0, 10);
  const picks = ["karpathy/autoresearch", "headroomlabs-ai/headroom", "pingdotgg/t3code", "vercel-labs/agent-desktop", "stablyai/orca", "morluto/rea"].map(n => R.find(r => r.r === n));
  const pa = document.getElementById("paths");
  const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  dumbbell(pa, picks.map(r => ({ label: r.r, x0: day(r.c), x1: day(r.c) + r.toPeak, a: r.toPeak > 60, repo: r,
    tip: () => `${r.r}<br>created ${r.c} · best week <b>${iso(day(r.c) + r.toPeak)}</b><br>${r.toPeak} days · ${fmt(r.s)} stars` })),
    { domain: [0, 338], ticks: [0, 59, 120, 181, 243, 304], tickFmt: v => M[new Date(Date.parse("2026-01-01") + v * 864e5).getUTCMonth()], onPick: row => gh(row.repo.r) });
  table(pa, ["Repo", "Created", "Best week", "Days", "Days to 1k stars", "Stars"], picks.map(r => [r.r, r.c, iso(day(r.c) + r.toPeak), r.toPeak, r.first1k, r.s]));

  const fs = document.getElementById("first");
  scatter(fs, early.map(r => ({ ...r, a: r.toPeak > 60 })), {
    x: { v: r => r.first1k, domain: [0, 230] }, y: { v: r => r.toPeak, domain: [0, 330] },
    xTicks: [0, 30, 60, 90, 120, 150, 180, 210], yTicks: [0, 60, 120, 180, 240, 300], xl: v => v + "d", yl: v => v + "d",
    xTitle: "days to 1,000 stars", yTitle: "days to best week",
    tip: r => `${r.r}<br>1k stars in ${r.first1k}d · best week day <b>${r.toPeak}</b>`, onPick: r => gh(r.r),
    labels: [{ r: "morluto/rea" }, { r: "pingdotgg/t3code" }, { r: "vercel-labs/agent-desktop" }],
  });
  const late = early.filter(r => r.toPeak > 60), soon = early.filter(r => r.toPeak <= 60);
  table(fs, ["Group", "Repos", "Median days to 1k stars", "Median days to best week"],
    [["Best week after day 60", late.length, med(late.map(r => r.first1k)), med(late.map(r => r.toPeak))], ["Best week by day 60", soon.length, med(soon.map(r => r.first1k)), med(soon.map(r => r.toPeak))]]);

  const K = [["Mentions MCP", "MCP"], ["Awesome list", "List"], ["Agent skill", "Skill"], ["AI tool", "AI tool"], ["Everything else", "Other"]];
  const rows = K.map(([label, t]) => ({ label, a: t === "MCP", repos: R.filter(r => r.type === t) }));
  const kd = document.getElementById("kinds");
  strip(kd, rows, { domain: [0, 330], ticks: [0, 60, 120, 180, 240, 300], tickFmt: v => Math.round(v) + "", unit: "d", value: r => r.toPeak,
    tip: r => `${r.r}<br>best week <b>${r.toPeak} days</b> after creation`, onPick: r => gh(r.r) });
  table(kd, ["Kind of repo", "Repos", "Median days to best week"], rows.map(r => [r.label, r.repos.length, med(r.repos.map(x => x.toPeak))]));
}
