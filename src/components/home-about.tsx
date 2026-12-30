import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@/components/ui/button";
import { CARD_ORIGIN } from "@/lib/published-list";

// What the first visit's front page says under the board. src/lib/page-texts.ts carries the same
// words for visitors without JavaScript, so people and search engines read one page (src/drawn-pages.test.tsx checks).

export function HomeAbout() {
  return (
    <section className="grid items-center gap-8 py-14 md:px-5 md:py-20 xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] xl:gap-14">
      <div className="space-y-6">
        <h2 className="font-display text-4xl leading-[1.05] font-bold text-balance md:text-5xl">A GitHub stars manager</h2>
        <Link to="/organize" className={`${buttonVariants()} h-13 px-9 text-base`}>Sort my stars</Link>
      </div>
      <img src={`${CARD_ORIGIN}/guides/img/stars-table.webp`} width={1712} height={608} className="h-auto w-full rounded-lg" loading="lazy"
        alt="Stard's stars table sorted by health: minio/minio and filebrowser/filebrowser are archived and score 0.0, while uptime-kuma and jellyfin score above 9." />
    </section>
  );
}
