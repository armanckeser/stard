// The charts in /blog/self-hosted-2026/, drawn from its data.json.
import { load, hbars, table, short } from "../blog.js";
const d = await load(), R = d.repos;
const gh = r => location.assign("/repo/" + r);
const pct = r => (100 * r.gained) / r.start;

const most = [...R].sort((a, b) => b.gained - a.gained).slice(0, 10);
const m = document.getElementById("most");
hbars(m, most.map((r, i) => ({ label: r.r, v: r.gained, a: i === 0, repo: r, tip: () => `${r.r}<br>replaces ${r.replaces} · <b>+${Math.round(pct(r))}%</b>` })),
  { valueFmt: v => "+" + short(v), onPick: row => gh(row.repo.r) });
table(m, ["Repo", "Replaces", "Stars on Jan 1", "Gained in 2026"], most.map(r => [r.r, r.replaces, r.start, r.gained]));

const fast = R.filter(r => r.start >= 1000).sort((a, b) => pct(b) - pct(a)).slice(0, 10);
const f = document.getElementById("fast");
hbars(f, fast.map((r, i) => ({ label: r.r, v: pct(r), a: i === 0, repo: r, tip: () => `${r.r}<br>${short(r.start)} → ${short(r.s)} stars` })),
  { valueFmt: v => "+" + Math.round(v) + "%", onPick: row => gh(row.repo.r) });
table(f, ["Repo", "Replaces", "Stars on Jan 1", "Growth"], fast.map(r => [r.r, r.replaces, r.start, Math.round(pct(r)) + "%"]));
