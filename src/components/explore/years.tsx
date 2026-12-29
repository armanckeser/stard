import { StarsLink } from "@/components/explore/stars-link";
import { Swatch } from "@/components/explore/swatch";
import { starsLink } from "@/lib/freshness";
import type { TasteYear } from "@/lib/topics";

const NUMBER = new Intl.NumberFormat("en-US");

/** A row a year: what it was about, in the colour of the language it starred most. `cut` is a year whose earlier stars weren't read. */
export function Years({ years, colorOf, cut }: { years: TasteYear[]; colorOf: (language: string) => string | undefined; cut: number | null }) {
  if (years.length === 0) return null;
  const [only, second] = years;
  return (
    <section>
      <h2 className="font-display text-2xl font-bold sm:text-3xl">{second ? "What each year was about" : `What ${only.year} was about`}</h2>
      <p className="mt-1.5 mb-5 text-muted-foreground">{second ? "The topics that set each year apart from the others." : "The topics its repos share most."}</p>
      <ol>
        {years.map(({ year, stars, language, topics }) => (
          <li key={year} className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 border-t py-4 sm:grid-cols-[6.5rem_1fr_auto]">
            <span className="font-display text-3xl font-bold tabular-nums" style={{ color: language ? colorOf(language) : undefined }}>{year}</span>
            <span className="order-last col-span-2 font-display text-xl leading-snug font-semibold text-balance sm:order-none sm:col-span-1 sm:text-2xl">
              {topics.map((topic, i) => (
                <span key={topic.name}>
                  {i > 0 && ", "}
                  <StarsLink search={starsLink({ topics: topic.spellings.map((spelling) => `+${spelling}`).join(","), starredMin: `${year}-01-01`, starredMax: `${year}-12-31` })} className="font-semibold! no-underline! hover:underline!">{topic.name.replaceAll("-", " ")}</StarsLink>
                </span>
              ))}
            </span>
            <span className="text-right text-sm text-muted-foreground">
              <span className="tabular-nums">{NUMBER.format(stars)} stars{cut === year ? " read" : ""}</span>
              {language && <span className="flex items-center justify-end gap-1.5"><Swatch color={colorOf(language) ?? "var(--foreground)"} />most in {language}</span>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
