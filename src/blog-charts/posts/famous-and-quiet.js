// The charts in /blog/famous-and-quiet/, drawn from its data.json.
import { histogram, scatter, hbars, table, fmt, short } from "../blog.js";
export function draw(d, open) {
  const R = d.repos;
  const gh = open;
  const line = r => `${fmt(r.s)} stars · last push ${r.pushed} · +${fmt(r.last30)} in 30 days`;

  const B = [["≤7 days", -99, 7], ["8–30", 8, 30], ["31–59", 31, 59], ["60–89", 60, 89], ["90–179", 90, 179], ["180+", 180, 9999]];
  const bins = B.map(([label, lo, hi]) => ({ label, a: lo >= 60, repos: R.filter(r => r.quiet >= lo && r.quiet <= hi) }));
  const q = document.getElementById("quiet");
  histogram(q, bins, { pick: 3, line });
  table(q, ["Days since push", "Repos", "Stars in last 30 days"], bins.map(b => [b.label, b.repos.length, b.repos.reduce((s, r) => s + r.last30, 0)]));

  const quiet = R.filter(r => r.quiet >= 60).sort((a, b) => b.last30 - a.last30);
  const sc = document.getElementById("scatter");
  scatter(sc, R.map(r => ({ ...r, a: r.quiet >= 60 })), {
    x: { v: r => Math.max(r.quiet, 0), domain: [0, 310] }, y: { v: r => r.last30, domain: [5, 200000], log: true },
    xTicks: [0, 60, 120, 180, 240, 300], yTicks: [10, 100, 1000, 10000, 100000], xl: v => v + "d", yl: short,
    xTitle: "days since last push", yTitle: "stars in last 30 days", shade: [60, 310],
    tip: r => `${r.r}<br><b>+${fmt(r.last30)}</b> in 30 days · quiet ${Math.max(r.quiet, 0)}d`, onPick: r => gh(r.r),
    labels: [{ r: "cloudflare/security-audit-skill" }, { r: "multica-ai/andrej-karpathy-skills", dy: 16 }, { r: "karpathy/autoresearch" }],
  });
  table(sc, ["Repo", "Days since push", "Stars in 30 days", "Stars"], quiet.map(r => [r.r, r.quiet, r.last30, r.s]));

  const t = document.getElementById("top"), top = quiet.slice(0, 10);
  hbars(t, top.map((r, i) => ({ label: r.r, v: r.last30, a: i === 0, repo: r, tip: () => `${r.r}<br>no push in <b>${r.quiet} days</b> · ${fmt(r.s)} stars` })),
    { valueFmt: v => "+" + short(v), onPick: row => gh(row.repo.r) });
  table(t, ["Repo", "Kind", "Days since push", "Stars in 30 days"], top.map(r => [r.r, r.type, r.quiet, r.last30]));

  const K = [["List", "Awesome list or prompts"], ["AI tool", "AI tool or agent"], ["Skill", "Agent skill"], ["Other", "Everything else"], ["MCP", "Mentions MCP"]];
  const kinds = K.map(([k, label]) => { const g = R.filter(r => r.type === k), n = g.filter(r => r.quiet >= 60).length; return { label, n, total: g.length, v: 100 * n / g.length }; });
  const k = document.getElementById("kinds");
  hbars(k, kinds.map(x => ({ ...x, a: x.label.startsWith("Awesome"), tip: () => `<b>${x.n}</b> of ${x.total} quiet` })), { valueFmt: v => Math.round(v) + "%", max: 25 });
  table(k, ["Kind of repo", "Repos", "No push in 60+ days", "Share"], kinds.map(x => [x.label, x.total, x.n, Math.round(x.v) + "%"]));
}
