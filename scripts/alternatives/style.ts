import { REPO_HEALTH_CSS } from "../../worker/src/repo-health.ts";

// The /alternatives/ pages in the app's own look: its dark tokens (src/index.css), Clash
// Display titles over Space Grotesk, the Explore stat tiles, the All Stars table and the
// /repo page's health block, whose styles come from the Worker so the two never drift.

export const STYLE = `
:root{color-scheme:dark;--bg:oklch(.13 0 0);--panel:oklch(.17 .005 163);--raise:oklch(.22 .01 163);--ink:oklch(.95 0 0);--soft:oklch(.66 0 0);--line:rgba(255,255,255,.08);--accent:oklch(.72 .19 163);--good:oklch(.72 .19 163);--warn:oklch(.8 .15 85);--bad:oklch(.65 .2 25);--gold:#ffd84d;--display:"Clash Display","Space Grotesk",system-ui,sans-serif}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "Space Grotesk",system-ui,sans-serif}
a{color:var(--gold);text-underline-offset:3px}
.strip{border-bottom:1px solid var(--line);padding:6px 16px;text-align:center;font-size:13px;color:var(--soft)}
.strip a{text-decoration:none;font-weight:600}
main{max-width:1040px;margin:0 auto;padding:20px 16px 56px}
.top{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:28px;font-size:14px}
.top a{color:var(--soft);text-decoration:none;font-weight:600;padding:6px 10px;border-radius:8px}
.top a:hover{color:var(--ink);background:var(--raise)}
.top a.home{color:var(--ink);font-weight:700;margin-right:auto;padding-left:0}
.top a.home:hover{background:none}
.top a.home span{color:var(--gold)}
.top a[aria-current]{color:var(--accent);background:color-mix(in oklch,var(--accent) 12%,transparent)}
.crumb{margin:0 0 6px;font-size:13px;color:var(--soft)}
.crumb a{color:var(--soft)}
.sub{margin:-12px 0 16px;font-size:19px}
h1{font:700 clamp(30px,6vw,44px)/1.08 var(--display);letter-spacing:-.01em;margin:0 0 20px;text-wrap:balance;overflow-wrap:break-word}
h2{font:600 22px/1.2 var(--display);margin:40px 0 14px}
.muted{color:var(--soft)}
p.muted{font-size:14px}
.panel{border:1px solid var(--line);border-radius:12px;background:var(--panel);padding:16px}
.banner{border:1px solid var(--line);border-radius:12px;background:var(--panel);padding:16px;margin:0 0 16px}
.banner p{margin:0}
.label{display:block;font-size:13px;color:var(--soft)}
.target{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin:0 0 16px}
.target .what{flex:1;min-width:220px}
.target .name{font:600 24px/1.2 var(--display);overflow-wrap:anywhere}
.target .name .owner{color:var(--soft);font-weight:500}
.target .desc{margin:4px 0 0;color:var(--soft);font-size:15px}
.target .meta{display:flex;flex-wrap:wrap;gap:6px 16px;margin:8px 0 0;font-size:14px;color:var(--soft)}
.target .meta b{color:var(--ink)}
.prose p{max-width:72ch}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:16px 0 0}
.tile{border:1px solid var(--line);border-radius:12px;background:var(--panel);padding:16px}
.tile b{display:block;font-size:28px;line-height:1.15;margin-top:8px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.tile small{display:block;font-size:13px;color:var(--soft);overflow-wrap:anywhere}
@media (max-width:720px){.tiles{grid-template-columns:repeat(2,1fr)}.tile b{font-size:24px}}
.pill{display:inline-block;padding:1px 9px;border-radius:99px;font-size:12px;font-weight:600;background:var(--raise);color:var(--ink);white-space:nowrap}
.pill.hp{background:var(--good);color:oklch(.13 0 0);font-variant-numeric:tabular-nums}
.pill.hp.fair{background:var(--warn)}
.pill.hp.poor{background:var(--bad)}
.lic.flag{color:var(--warn)}
.pill.flag{background:color-mix(in oklch,var(--warn) 20%,transparent);color:var(--warn)}
.pill.paid{background:color-mix(in oklch,var(--gold) 18%,transparent);color:var(--gold)}
.lang{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.dot{width:10px;height:10px;border-radius:50%;flex:none;background:var(--soft)}
.table{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--bg)}
table{border-collapse:collapse;width:100%;font-size:14px}
th,td{text-align:left;padding:14px 12px;border-bottom:1px solid var(--line);vertical-align:middle}
tbody tr:last-child>*{border-bottom:0}
thead th{font-weight:600;color:var(--ink);white-space:nowrap}
thead button{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:4px}
thead button:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px}
thead button::after{content:"";width:0;height:0;border:4px solid transparent;opacity:.35;border-top-color:currentColor;margin-top:4px}
thead button[data-dir=asc]::after{border-top-color:transparent;border-bottom-color:currentColor;margin:0 0 4px;opacity:1}
thead button[data-dir=desc]::after{opacity:1}
tbody tr:hover{background:color-mix(in oklch,var(--panel) 70%,transparent)}
tbody th{font-weight:400;width:40%;max-width:0}
tbody th a{color:var(--ink);text-decoration:none;font-weight:700;overflow-wrap:anywhere}
tbody th a:hover{text-decoration:underline}
tbody th p{margin:2px 0 0;font-size:13px;color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
td.n{font-variant-numeric:tabular-nums;white-space:nowrap}
td.soft{color:var(--soft)}
td .spark{display:block}
@media (max-width:760px){
  thead{display:none}
  table,tbody,tr,th,td{display:block}
  tbody tr{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;padding:12px 14px;border-bottom:1px solid var(--line)}
  tbody tr:last-child{border-bottom:0}
  tbody th,tbody td{padding:0;border:0;font-size:13px}
  tbody th{flex-basis:100%;width:auto;max-width:100%;font-size:15px}
  td.wide{display:none}
  tbody th{flex:1 1 calc(100% - 72px);min-width:0}
  td.hp{order:1;margin-left:auto}
  td.meta{order:2;color:var(--soft)}
  .related{display:block}
  .related li{border-bottom:1px solid var(--line)}
  .related a{border:0;background:none;border-radius:0;padding:10px 0}
}
.picks{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(300px,1fr))}
.pick{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:12px;background:var(--panel);overflow:hidden}
.pick .body{display:flex;flex-direction:column;gap:12px;padding:16px;flex:1}
.pick .head{display:flex;gap:10px;align-items:flex-start}
.rank{flex:none;display:inline-grid;place-items:center;min-width:28px;height:28px;padding:0 6px;border-radius:99px;background:var(--ink);color:var(--bg);font:700 13px/1 "Space Grotesk",sans-serif;font-variant-numeric:tabular-nums}
.pick h3{margin:0;font:600 19px/1.25 var(--display);overflow-wrap:anywhere;flex:1;min-width:0}
.pick h3 a{color:var(--ink);text-decoration:none}
.pick h3 a:hover{text-decoration:underline}
.pick h3 .owner{display:block;font:400 13px/1.3 "Space Grotesk",sans-serif;color:var(--soft)}
.pick .facts{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:13px;color:var(--soft)}
.pick .facts b{color:var(--ink);font-weight:600}
.pick .desc{margin:0;font-size:14px;color:var(--soft)}
.pick .note{margin:0;font-size:14px;padding:10px 12px;border-radius:8px;background:color-mix(in oklch,var(--warn) 10%,transparent);border:1px solid color-mix(in oklch,var(--warn) 25%,transparent)}
.pick .health{background:var(--bg);padding:14px}
.pick .health-top{gap:12px}
.pick .score{width:64px;height:64px}
.pick .score b{font-size:22px}
.pick .score span{font-size:10px}
.pick .parts{margin-top:12px;font-size:13px}
.pick .parts li{grid-template-columns:150px 1fr 28px}
.pick .chart.small .bars{height:40px}
.pick .chart figcaption{font-size:13px;margin-bottom:4px}
.pick .chart.small b{font-size:18px}
.actions{display:flex;gap:8px;margin-top:auto}
.btn{flex:1;display:block;text-align:center;padding:10px 14px;border-radius:8px;font-weight:700;font-size:14px;text-decoration:none;border:1px solid var(--line);color:var(--ink);background:var(--raise)}
.btn:hover{border-color:color-mix(in oklch,var(--ink) 30%,transparent)}
.btn.main{background:var(--good);border-color:transparent;color:oklch(.13 0 0)}
.btn.main:hover{filter:brightness(1.08)}
.btn.star{background:var(--gold);border-color:transparent;color:#1a1405}
.stard{margin:40px 0 0;display:grid;gap:16px;align-items:center;grid-template-columns:1fr auto}
.stard h2{margin:0 0 6px}
.stard p{margin:0;color:var(--soft);max-width:60ch}
.stard .actions{flex-direction:column;min-width:220px}
@media (max-width:640px){.stard{grid-template-columns:1fr}.stard .actions{min-width:0}}
.related{list-style:none;padding:0;margin:0;display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(240px,1fr))}
.related li{margin:0}
.related a{display:block;height:100%;border:1px solid var(--line);border-radius:10px;padding:12px 14px;background:var(--panel);color:var(--ink);text-decoration:none;font-weight:600}
.related a:hover{border-color:color-mix(in oklch,var(--accent) 50%,transparent)}
.related a small{display:block;margin-top:2px;font-weight:400;font-size:13px;color:var(--soft)}
@media (max-width:480px){.pick .parts li{grid-template-columns:1fr 28px}}
.facts-row{display:flex;flex-wrap:wrap;gap:6px 18px;margin:16px 0 0;padding:0;list-style:none;color:var(--soft);font-size:15px}
.facts-row b{color:var(--ink)}
${REPO_HEALTH_CSS}`;
