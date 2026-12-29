// The charts in /blog/self-hosted-2026/, drawn from its data.json.
import { heatmap, multiples, dumbbell, table, fmt, short } from "../blog.js";
export function draw(d, open) {
  const R = d.repos, by = Object.fromEntries(R.map(r => [r.r, r]));
  const gh = open;
  const pct = r => (100 * r.gained) / r.start;
  const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const week = i => { const t = new Date(d.weekStart[i]); return `week of ${M[t.getUTCMonth()]} ${t.getUTCDate()}`; };
  // One tick at the first week of each quarter.
  const ticks = d.weekStart.flatMap((s, i) => { const m = +s.slice(5, 7) - 1; return m > 0 && s.slice(8) <= "07" && m % 3 === 0 ? [[i, M[m]]] : []; });

  const h = document.getElementById("heat"), rows = d.heat.map(r => ({ label: r, values: d.weekly[r], repo: r, a: r === "coollabsio/coolify" }));
  heatmap(h, rows, { cols: d.weekStart, ticks: [[0, "Jan"], ...ticks], onPick: row => gh(row.repo),
    tip: (row, i, v) => `${row.label}<br><b>+${fmt(v)}</b> stars · ${week(i)}` });
  table(h, ["Repo", "Replaces", "Gained in 2026", "Busiest week", "Stars that week"], d.heat.map(r => {
    const w = d.weekly[r], max = Math.max(...w);
    return [r, by[r].replaces, by[r].gained, week(w.indexOf(max)).slice(8), max];
  }));

  const fast = R.filter(r => r.start >= 1000).sort((a, b) => pct(b) - pct(a)).slice(0, 6);
  const still = R.filter(r => r.start >= 10000).sort((a, b) => pct(a) - pct(b)).slice(0, 6);
  const s = document.getElementById("slope"), L = Math.log10;
  dumbbell(s, [...fast, ...still].map(r => ({ label: r.r.split("/")[1], x0: L(r.start), x1: L(r.s), a: pct(r) >= 40, repo: r,
    tip: () => `${r.r}<br>${short(r.start)} → ${short(r.s)} stars · <b>+${Math.round(pct(r))}%</b>` })),
    { domain: [L(1000), L(200000)], ticks: [3, 4, 5].map(Number), tickFmt: v => short(10 ** v), onPick: row => gh(row.repo.r) });
  table(s, ["Repo", "Replaces", "Stars on Jan 1", "Stars on Dec 6", "Growth"], [...fast, ...still].map(r => [r.r, r.replaces, r.start, r.s, Math.round(pct(r)) + "%"]));

  const names = { "coollabsio/coolify": "Coolify", "Dokploy/dokploy": "Dokploy", "openbao/openbao": "OpenBao", "dokku/dokku": "Dokku", "caprover/caprover": "CapRover", "hashicorp/vault": "Vault (BSL)" };
  const grow = new Set(["coollabsio/coolify", "Dokploy/dokploy", "openbao/openbao"]);
  const order = ["coollabsio/coolify", "dokku/dokku", "Dokploy/dokploy", "caprover/caprover", "openbao/openbao", "hashicorp/vault"];
  const p = document.getElementById("pairs");
  multiples(p, order.map(r => ({ title: names[r], values: d.weekly[r], a: grow.has(r), repo: r })), {
    ticks: [[0, "Jan"], ...ticks], onPick: panel => gh(panel.repo),
    tip: (panel, i) => `${panel.title}<br><b>+${fmt(panel.values[i])}</b> stars · ${week(i)}` });
  table(p, ["Repo", "Stars in 2026 (weekly sum)", "Jan to Mar", "Last 13 weeks"], order.map(r => {
    const w = d.weekly[r], sum = a => a.reduce((x, y) => x + y, 0);
    return [r, sum(w), sum(w.slice(0, 13)), sum(w.slice(-13))];
  }));
}
