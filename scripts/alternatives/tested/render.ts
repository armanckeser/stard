// A page whose picks were installed and measured by hand. Text fields are trusted HTML written in
// the page's own data file (tested/<slug>.ts); numbers come only from the test run it describes.

/** Works after the documented install, with nothing else to set up; or what it took; or not at all. */
export type Signal = { state: "yes" | "some" | "no"; text: string };
export type TestedTool = {
  repo: string; /** Other repos in the same install. */ with?: string[]; name: string; version: string; license: string;
  install: string;
  containers: number; firstScreenSeconds: number; idleMb: number; loadMb: number;
  /** Whether the shop's failed checkouts were on screen, and how. */
  failure: Signal; logs: Signal; traces: Signal; alerts: Signal;
  /** One line under the heading, the paragraphs, then the one real annoyance. */
  verdict: string; body: string[]; annoyance: string;
  image: { src: string; width: number; height: number; alt: string; caption: string };
};
export type Tested = {
  title: string; description: string; h1: string; sub: string;
  /** The short answer: what to pick for which situation. */
  picks: { when: string; pick: string }[]; stay: string;
  surprise: string; tools: TestedTool[]; tableNote: string; method: string;
  /** Plain facts for the repos on the list that were not run. */
  untested: Record<string, string>;
};

const mb = (value: number) => (value >= 1024 ? `${(value / 1024).toFixed(1)} GB` : `${value} MB`);
const duration = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`);
const anchor = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const MARK = { yes: "Yes", some: "Partly", no: "No" };

const signal = (label: string, value: Signal) => `<td data-label="${label}"><b class="sig ${value.state}">${MARK[value.state]}</b><span>${value.text}</span></td>`;

function comparison(page: Tested): string {
  const most = Math.max(...page.tools.map((tool) => tool.loadMb));
  const head = ["Tool", "Shows failed checkouts", "RAM, shop running", "RAM, idle", "Containers", "First useful screen", "Logs", "Traces", "Alert rules"];
  const rows = page.tools.map((tool) => `<tr><th scope="row"><a href="#${anchor(tool.name)}">${tool.name}</a><small>${tool.version}</small></th>` +
    signal(head[1], tool.failure) + `<td data-label="${head[2]}" class="ram"><b>${mb(tool.loadMb)}</b><i style="width:${Math.max(2, Math.round((tool.loadMb / most) * 100))}%"></i></td>` +
    `<td data-label="${head[3]}">${mb(tool.idleMb)}</td><td data-label="${head[4]}">${tool.containers}</td><td data-label="${head[5]}">${duration(tool.firstScreenSeconds)}</td>` +
    signal("Logs", tool.logs) + signal("Traces", tool.traces) + signal("Alert rules", tool.alerts) + `</tr>`);
  return `<div class="table tested"><table><thead><tr>${head.map((label) => `<th scope="col">${label}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
}

const section = (tool: TestedTool) => `<article class="run" id="${anchor(tool.name)}"><h3>${tool.name}</h3><p class="verdict">${tool.verdict}</p>` +
  `<figure><a href="${tool.image.src}"><img src="${tool.image.src}" width="${tool.image.width}" height="${tool.image.height}" alt="${tool.image.alt}" loading="lazy" decoding="async"></a><figcaption>${tool.image.caption}</figcaption></figure>` +
  `<div class="prose">${tool.body.map((text) => `<p>${text}</p>`).join("")}<p class="annoyance"><b>What annoyed us:</b> ${tool.annoyance}</p></div>` +
  `<p class="links"><a href="https://github.com/${tool.repo}">${tool.repo} on GitHub</a><a href="${tool.install}">Install docs</a><a href="/repo/${tool.repo}">Repo health</a><span>${tool.license}</span></p></article>`;

/** The page under its h1. `rest` is the rows of the picks nobody ran, drawn by pages.ts. */
export function testedHtml(page: Tested, rest: string): string {
  return `<p class="sub">${page.sub}</p>
<section class="banner answer" aria-label="Short answer"><dl>${page.picks.map(({ when, pick }) => `<div><dt>${when}</dt><dd>${pick}</dd></div>`).join("")}</dl></section>
<div class="prose"><p>${page.surprise}</p><p>${page.stay}</p></div>
<h2>What we measured</h2>
${comparison(page)}
<p class="muted">${page.tableNote}</p>
<h2>What each tool was like</h2>
${page.tools.map(section).join("\n")}
<h2 id="not-tested">Not tested</h2>
${rest}
<h2 id="method">How we tested</h2>
<div class="prose">${page.method}</div>`;
}
