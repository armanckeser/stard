import { CARD_ORIGIN } from "@/lib/published-list";

// What the front page says under the search box. src/lib/page-texts.ts carries the same words for
// visitors without JavaScript, so people and search engines read one page (src/drawn-pages.test.tsx checks).
const FEATURES = [
  ["Dead repos", "The archived repos you starred, with live replacements."],
  ["GitHub Lists", "Sort stars in bulk, or let an AI agent do the first pass."],
  ["Tags and ratings", "Notes and 1 to 5 stars, past GitHub's 32-List cap."],
  ["Yours to run", "npx github-stars-organizer or Docker."],
];
const LINKS = [["/dead", "Check your stars"], ["/organize", "Open the organizer"], ["/guides/", "Guides"], ["/alternatives/", "Alternatives"], ["https://github.com/armanckeser/stard", "GitHub"]];
// The public site serves these; the npx and self-hosted builds have no page at them.
const ON_SITE = ["/guides/", "/alternatives/"];

export function HomeAbout() {
  return (
    <section className="mx-auto max-w-3xl space-y-4 pt-10">
      <h2 className="text-center font-display text-2xl font-bold">A GitHub stars manager</h2>
      <img src={`${CARD_ORIGIN}/guides/img/stars-sorted-by-health.webp`} width={1810} height={730} className="h-auto w-full rounded-xl border" loading="lazy"
        alt="Stard's stars table sorted by health: minio/minio and filebrowser/filebrowser are archived and score 0.0, while uptime-kuma, jellyfin and vaultwarden score above 9." />
      <ul className="grid gap-3 sm:grid-cols-2">
        {FEATURES.map(([title, text]) => (
          <li key={title} className="rounded-xl border bg-card p-4">
            <strong className="block font-display">{title}</strong>
            <span className="text-sm text-muted-foreground">{text}</span>
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
        {LINKS.map(([href, label]) => <a key={href} href={ON_SITE.includes(href) ? `${CARD_ORIGIN}${href}` : href} className="font-medium underline-offset-4 hover:underline">{label}</a>)}
      </p>
    </section>
  );
}
