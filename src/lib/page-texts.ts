// What visitors without JavaScript, and crawlers that don't run it, read at each of the app's
// addresses. A page with no text of its own says what the front page does.

const FRONT = `<h1>Find the dead repos in your GitHub stars</h1>
<p>See which starred repos were archived, and what to use now. Then sort the rest, see your year in stars, make README cards or play with them.</p>
<h2>A GitHub stars manager</h2>
<img src="/guides/img/stars-sorted-by-health.webp" width="1810" height="730" alt="Stard's stars table sorted by health: minio/minio and filebrowser/filebrowser are archived and score 0.0, while uptime-kuma, jellyfin and vaultwarden score above 9.">
<ul>
<li><strong>Dead repos</strong> The archived repos you starred, with live replacements.</li>
<li><strong>GitHub Lists</strong> Sort stars in bulk, or let an AI agent do the first pass.</li>
<li><strong>Tags and ratings</strong> Notes and 1 to 5 stars, past GitHub's 32-List cap.</li>
<li><strong>Yours to run</strong> npx github-stars-organizer or Docker.</li>
</ul>
<p><a href="/dead">Check your stars</a> <a href="/organize">Open the organizer</a> <a href="/guides/">Guides</a> <a href="/alternatives/">Alternatives</a> <a href="https://github.com/armanckeser/stard">GitHub</a></p>`;

const TEXTS: Record<string, string> = {
  "/dead": `<h1>Find the dead repos in your GitHub stars</h1>
<p>Type a GitHub username to see which starred repos were archived or have had no push in 2 years, and what to use now. No sign-in.</p>
<p>Replacements for the best-known archived repos are picked by hand: Atom, neofetch, MinIO, Watchtower, File Browser, Create React App, react-beautiful-dnd and more. For the rest, Stard searches GitHub for a live repo that does the same job.</p>
<p><a href="/">What Stard does</a> · <a href="/guides/find-alternative-to-archived-github-repo/">How to replace an archived repo</a> · <a href="/alternatives/">Open-source alternatives</a></p>`,
  // The organizer has its own text, so search engines don't see two copies of the home page.
  "/organize": `<h1>Organize your GitHub stars into Lists</h1>
<p>The Stard organizer: a table of every repo you starred, with stars, language and last push. Type a GitHub username to load public stars, no sign-in.</p>
<p>Select repos to move them into GitHub Lists in bulk, and add tags, notes and 1 to 5 ratings. Run Stard yourself with <code>npx github-stars-organizer</code> or Docker to get a health score for every star, find the archived repos and sync every change back to GitHub.</p>
<p><a href="/">What Stard does</a> · <a href="/guides/organize-github-stars/">How to organize 500+ stars</a> · <a href="/alternatives/">Open-source alternatives</a></p>`,
};

/** The build asks for a page with a slash at its end, which browsers leave out. */
export const textOf = (address: string): string => TEXTS[address.replace(/\/$/, "")] ?? FRONT;
