// What visitors without JavaScript, and crawlers that don't run it, read at an address besides the
// screen the build drew there. An address whose screen isn't drawn says what the front page does.

const FRONT = `<h1>Find the dead repos in your GitHub stars</h1>
<h2>A GitHub stars manager</h2>
<img src="/guides/img/stars-table.webp" width="1712" height="608" alt="Stard's stars table sorted by health: minio/minio and filebrowser/filebrowser are archived and score 0.0, while uptime-kuma and jellyfin score above 9.">
<p><a href="/organize">Sort my stars</a></p>
<p><a href="/dead">Dead repos</a> <a href="/organize">All stars</a> <a href="/finds">Early finds</a> <a href="/explore">Your taste</a> <a href="/play">Play</a> <a href="/compose">README cards</a> <a href="/guides/">Guides</a> <a href="/alternatives/">Alternatives</a></p>`;

const TEXTS: Record<string, string> = {
  "/": "",
  "/hub": "",
  "/finds": "",
  "/wrapped": "",
  "/play": "",
  "/dead": `<p>Type a GitHub username to see which starred repos were archived or have had no push in 2 years, and what to use now. No sign-in.</p>
<p>Replacements for the best-known archived repos are picked by hand: Atom, neofetch, MinIO, Watchtower, File Browser, Create React App, react-beautiful-dnd and more. For the rest, Stard searches GitHub for a live repo that does the same job.</p>
<p><a href="/">Stard</a> · <a href="/guides/find-alternative-to-archived-github-repo/">How to replace an archived repo</a> · <a href="/alternatives/">Open-source alternatives</a></p>`,
  // The organizer has its own text, so search engines don't see two copies of the home page.
  "/organize": `<h2>Organize your GitHub stars into Lists</h2>
<p>The Stard organizer: a table of every repo you starred, with stars, language and last push. Type a GitHub username to load public stars, no sign-in.</p>
<p>Select repos to move them into GitHub Lists in bulk, and add tags, notes and 1 to 5 ratings. Run Stard yourself with <code>npx github-stars-organizer</code> or Docker to get a health score for every star, find the archived repos and sync every change back to GitHub.</p>
<p><a href="/">Stard</a> · <a href="/guides/organize-github-stars/">How to organize 500+ stars</a> · <a href="/alternatives/">Open-source alternatives</a></p>`,
};

/** The build asks for a page with a slash at its end, which browsers leave out. */
export const textOf = (address: string): string => (/^\/(guides|blog|alternatives|repo)(\/|$)/.test(address) ? "" : (TEXTS[address.replace(/\/$/, "")] ?? FRONT));
