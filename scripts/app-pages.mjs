// GitHub Pages has no SPA fallback: a deep link like /compose gets 404.html (the app)
// with a 404 status, which link checkers and search engines read as a dead page.
// Pages answers /compose with compose.html and a 200, so each fixed route in
// src/routes gets a copy of the app page under its own name. Routes with a
// parameter (list.$listId) can't be listed ahead of time and keep the 404 fallback.
// Each copy points its canonical link at its own address, so search engines index
// /run and /compose as pages of their own, and the pages people search for get
// their own title and description.
//
//   node scripts/app-pages.mjs dist
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The pages a route file list needs: compose.tsx → compose.html; root, index and $params need none. */
export function appPages(routeFiles) {
  return routeFiles
    .filter((file) => file.endsWith(".tsx") && !file.startsWith("__") && !file.includes("$"))
    .map((file) => file.replace(/\.tsx$/, ""))
    .filter((name) => name !== "index")
    .map((name) => `${name}.html`);
}

/** Titles and descriptions for the pages people search for; the rest keep the front page's. */
export const PAGE_HEADS = {
  "hub.html": {
    title: "Stard: find the dead repos in your GitHub stars",
    description: "Type a GitHub username to see which starred repos were archived and what to use now. Then sort your stars into Lists. Free, open source, no sign-in.",
  },
  "dead.html": {
    title: "Dead GitHub stars checker: find archived repos · Stard",
    body: `<h1>Find the dead repos in your GitHub stars</h1>
        <p>Type a GitHub username to see which starred repos were archived or have had no push in 2 years, and what to use now. No sign-in.</p>
        <p>Replacements for the best-known archived repos are picked by hand: Atom, neofetch, MinIO, Watchtower, File Browser, Create React App, react-beautiful-dnd and more. For the rest, Stard searches GitHub for a live repo that does the same job.</p>
        <p><a href="/">What Stard does</a> · <a href="/guides/find-alternative-to-archived-github-repo/">How to replace an archived repo</a> · <a href="/alternatives/">Open-source alternatives</a></p>`,
    description: "Type a GitHub username to see which starred repos were archived, and live replacements to switch to. Free, open source, no sign-in.",
  },
  "organize.html": {
    title: "Organize your GitHub stars into Lists · Stard",
    // The organizer has its own crawler text, so search engines don't see two copies of the home page.
    body: `<h1>Organize your GitHub stars into Lists</h1>
        <p>The Stard organizer: a table of every repo you starred, with stars, language and last push. Type a GitHub username to load public stars, no sign-in.</p>
        <p>Select repos to move them into GitHub Lists in bulk, and add tags, notes and 1 to 5 ratings. Run Stard yourself with <code>npx github-stars-organizer</code> or Docker to get a health score for every star, find the archived repos and sync every change back to GitHub.</p>
        <p><a href="/">What Stard does</a> · <a href="/guides/organize-github-stars/">How to organize 500+ stars</a> · <a href="/alternatives/">Open-source alternatives</a></p>`,
    description: "Sort your GitHub stars into Lists with tags, notes and 1 to 5 ratings, and find the dead repos. Free and open source: run with npx or self-host with Docker.",
  },
  "run.html": {
    title: "Play a card battle with your GitHub stars · Stard",
    description: "Every repo you starred becomes a card. Build a team and fight other teams: 5 wins finishes a run, 3 losses ends one. Type any GitHub username, no sign-in.",
  },
  "play.html": {
    title: "Card games made from your GitHub stars · Stard",
    description: "Every repo you starred is a card. Play a run against other developers' teams, or battle a friend. Type any GitHub username, no sign-in.",
  },
  "compose.html": {
    title: "GitHub profile README cards from your stars · Stard",
    description: "Cards for your GitHub profile README: your top four repos, short reviews and your Lists. Copy the Markdown into your profile. Type a username, no sign-in.",
  },
  "finds.html": {
    title: "Early finds: GitHub repos you starred first · Stard",
    description: "See which young repos you starred before they took off, and how many people came after you. Type any GitHub username, no sign-in.",
  },
  "explore.html": {
    title: "Your taste in GitHub stars, one dot each · Stard",
    description: "Every star you gave, one dot each: which language you left, what each year was about, and which big repos died. Type any GitHub username, no sign-in.",
  },
};

const attribute = (text) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The front page's HTML made into the page at /<name>: a canonical link to that address, and its own title and description. */
export function pageHtml(html, page) {
  const path = page.replace(/\.html$/, "");
  // /hub shows the front page, so its canonical link stays "/" and search engines keep one home page.
  let out = page === "hub.html" ? html : html.replace(/(rel="canonical" href="[^"]*?)\/?"/, `$1/${path}"`).replace(/(property="og:url" content="[^"]*?)\/?"/, `$1/${path}"`);
  const head = PAGE_HEADS[page];
  if (!head) return out;
  if (head.body) out = out.replace(/(<main[^>]*>)[\s\S]*?(<\/main>)/, `$1\n        ${head.body}\n      $2`);
  const title = attribute(head.title);
  const description = attribute(head.description);
  out = out.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
  for (const key of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
    out = out.replace(new RegExp(`(<meta ${key} content=")[^"]*"`), `$1${description}"`);
  }
  for (const key of ['property="og:title"', 'name="twitter:title"']) {
    out = out.replace(new RegExp(`(<meta ${key} content=")[^"]*"`), `$1${title}"`);
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = process.argv[2] ?? "dist";
  const routes = fileURLToPath(new URL("../src/routes", import.meta.url));
  const html = readFileSync(join(dist, "index.html"), "utf8");
  for (const page of appPages(readdirSync(routes))) {
    writeFileSync(join(dist, page), pageHtml(html, page));
    console.log(`${dist}/${page}`);
  }
}
