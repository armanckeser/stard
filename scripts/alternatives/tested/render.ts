// A page whose picks were installed and measured by hand. Text fields are trusted HTML written in
// the page's own data file (tested/<slug>.ts); numbers come only from the test run it describes.

/** Works after the documented install, with nothing else to set up; or what it took; or not at all. */
export type Signal = { state: "yes" | "some" | "no"; text: string };
/** One cell of the comparison: a yes/partly/no signal, megabytes (with a bar when `bar`), seconds, or plain text. */
export type Cell = Signal | { mb: number; bar?: true } | { seconds: number } | string;
export type TestedTool = {
  repo: string; /** Other repos in the same install. */ with?: string[]; name: string; version: string; license: string;
  install: string;
  /** The comparison row, one cell per entry of the page's `columns`. */
  cells: Cell[];
  /** One line under the heading, the paragraphs, then the one real annoyance. */
  verdict: string; body: string[]; annoyance: string;
  image: { src: string; width: number; height: number; alt: string; caption: string };
};
export type Tested = {
  title: string; description: string; h1: string; sub: string;
  /** The short answer: what to pick for which situation. */
  picks: { when: string; pick: string }[]; stay: string;
  surprise: string; tools: TestedTool[]; tableNote: string; method: string;
  /** The comparison's heading and column labels after "Tool". */
  tableTitle: string; columns: string[];
  /** Sections drawn after the comparison, such as how to move your data. */
  sections?: { id: string; title: string; html: string }[];
  /** Plain facts for the repos on the list that were not run. */
  untested: Record<string, string>;
};

const mb = (value: number) => (value >= 1024 ? `${(value / 1024).toFixed(1)} GB` : `${value} MB`);
const duration = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Number.isInteger(s) ? s : s.toFixed(1)} s`);
const anchor = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const MARK = { yes: "Yes", some: "Partly", no: "No" };

function cell(tool: TestedTool, i: number, label: string, tools: TestedTool[]): string {
  const value = tool.cells[i];
  if (typeof value === "string") return `<td data-label="${label}">${value}</td>`;
  if ("state" in value) return `<td data-label="${label}"><b class="sig ${value.state}">${MARK[value.state]}</b><span>${value.text}</span></td>`;
  if ("seconds" in value) return `<td data-label="${label}">${duration(value.seconds)}</td>`;
  if (!value.bar) return `<td data-label="${label}">${mb(value.mb)}</td>`;
  const most = Math.max(...tools.map((other) => (other.cells[i] as { mb: number }).mb));
  return `<td data-label="${label}" class="ram"><b>${mb(value.mb)}</b><i style="width:${Math.max(2, Math.round((value.mb / most) * 100))}%"></i></td>`;
}

function comparison(page: Tested): string {
  const rows = page.tools.map((tool) => `<tr><th scope="row"><a href="#${anchor(tool.name)}">${tool.name}</a><small>${tool.version}</small></th>` +
    page.columns.map((label, i) => cell(tool, i, label, page.tools)).join("") + `</tr>`);
  return `<div class="compared tested"><table><thead><tr>${["Tool", ...page.columns].map((label) => `<th scope="col">${label}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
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
<h2>${page.tableTitle}</h2>
${comparison(page)}
<p class="muted">${page.tableNote}</p>
${(page.sections ?? []).map(({ id, title, html }) => `<h2 id="${id}">${title}</h2>\n<div class="prose">${html}</div>`).join("\n")}
<h2>What each tool was like</h2>
${page.tools.map(section).join("\n")}
<h2 id="not-tested">Not tested</h2>
${rest}
<h2 id="method">How we tested</h2>
<div class="prose">${page.method}</div>`;
}
