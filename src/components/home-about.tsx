// What the front page says under the search box. index.html carries the same words for visitors
// without JavaScript, so people and search engines read one page (scripts/app-pages.test.mjs checks the links).
const linkClass = "font-medium text-foreground underline underline-offset-4";

export function HomeAbout() {
  return (
    <section className="mx-auto max-w-2xl space-y-4 pt-8 text-muted-foreground">
      <h2 className="font-display text-2xl font-bold text-foreground">Stard: a GitHub stars manager</h2>
      <p>You starred hundreds of repos and can't find the one you need. Stard reads your GitHub stars and helps you sort them into Lists, tag and rate them, and spot the repos that died.</p>
      <img src="/guides/img/stars-sorted-by-health.webp" width={1810} height={730} className="h-auto w-full rounded-lg border" loading="lazy"
        alt="Stard's stars table sorted by health: minio/minio and filebrowser/filebrowser are archived and score 0.0, while uptime-kuma, jellyfin and vaultwarden score above 9." />
      <ul className="list-disc space-y-2 pl-5">
        <li><strong className="text-foreground">GitHub Lists.</strong> Sort stars into your Lists by hand or in bulk, or let Claude Code or Codex suggest Lists and do the sorting. Every change syncs back to GitHub.</li>
        <li><strong className="text-foreground">Tags, notes and 1 to 5 ratings.</strong> GitHub stops at 32 Lists. Tags cut across Lists, and a note says why you starred a repo. You can search and filter on all three.</li>
        <li><strong className="text-foreground">Dead repos flagged.</strong> Every star gets a health score from commits, issues, contributors, star growth and releases. Archived and abandoned repos show up at a glance, with live alternatives.</li>
        <li><strong className="text-foreground">Yours to run.</strong> Run <code>npx github-stars-organizer</code> on your machine or self-host with Docker. Your token stays on your own machine or server.</li>
      </ul>
      <p><a href="/organize" className={linkClass}>Open the organizer</a> and type any GitHub username to look around first, no sign-in.</p>
      <h2 className="font-display text-xl font-bold text-foreground">More to do with your stars</h2>
      <p><a href="/run" className={linkClass}>Play a card battle</a> where every repo you starred is a card, make <a href="/compose" className={linkClass}>cards for your profile README</a>, or see <a href="/wrapped" className={linkClass}>your 2026 Wrapped</a>.</p>
      <h2 className="font-display text-xl font-bold text-foreground">Guides</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li><a href="/guides/organize-github-stars/" className={linkClass}>How to organize your GitHub stars, even 500+ of them</a></li>
        <li><a href="/guides/github-star-lists-limit/" className={linkClass}>The 32-List limit and what to do about the cap</a></li>
        <li><a href="/guides/find-dead-repos-in-github-stars/" className={linkClass}>Find dead and archived repos in your stars</a></li>
        <li><a href="/guides/export-github-stars/" className={linkClass}>Export your stars to JSON or CSV</a></li>
        <li><a href="/guides/" className={linkClass}>All guides</a></li>
      </ul>
      <p>Replacing a paid app or a dead repo? See <a href="/alternatives/" className={linkClass}>open-source alternatives, ranked by repo health</a>.</p>
      <p>Free and open source on <a href="https://github.com/armanckeser/stard" className={linkClass}>GitHub</a>.</p>
    </section>
  );
}
