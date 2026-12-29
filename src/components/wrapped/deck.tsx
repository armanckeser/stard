import { Link } from "@tanstack/react-router";
import { Download, Play, Share2 } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { hasShareSheet, savePicture, sharePicture } from "@/components/share-buttons";
import { Button, buttonVariants } from "@/components/ui/button";
import { slideUrl, type SlideId, type WrappedYear } from "@/lib/wrapped";

// The slides, one at a time: swiped, stepped with the arrow keys, or picked by name. The slide
// in front is the one the buttons underneath act on.

const NAMES: Record<SlideId, string> = { type: "Star type", taste: "Taste", called: "Early call", card: "Game card" };

// --tall is a slide's height: what the screen has left after the headline and the buttons, so a
// whole slide shows without scrolling. Everything here is sized from it before any picture loads.
const DECK = "[--tall:clamp(21rem,calc(100dvh-22rem),44rem)] md:[--tall:clamp(24rem,calc(100dvh-17rem),44rem)] xl:[--tall:clamp(26rem,calc(100dvh-9.5rem),46rem)] [--wide:calc(var(--tall)*9/16)] space-y-3";
const SLIDE = "h-(--tall) w-(--wide) shrink-0 rounded-xl";
const NAME_ROW = "flex h-11 w-(--wide) max-w-full gap-1.5";

export function Deck({ year, mine, post }: { year: WrappedYear; mine: boolean; post: string }) {
  const strip = useRef<HTMLUListElement>(null);
  const [front, setFront] = useState(0);
  const { login, stats, slides } = year;

  const step = () => {
    const [first, second] = strip.current!.children as unknown as HTMLElement[];
    return second ? second.offsetLeft - first.offsetLeft : 1;
  };
  const show = (index: number) => strip.current!.scrollTo({ left: Math.min(Math.max(index, 0), slides.length - 1) * step() });
  const onKeyDown = (event: KeyboardEvent) => {
    const to = { ArrowLeft: front - 1, ArrowRight: front + 1, Home: 0, End: slides.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    show(to);
  };

  return (
    <section aria-label="Slides" className={DECK}>
      <ul
        ref={strip}
        tabIndex={0}
        aria-label="Slides, arrow keys to move"
        onKeyDown={onKeyDown}
        onScroll={() => setFront(Math.round(strip.current!.scrollLeft / step()))}
        // The space after the last slide lets it come to the front like the others.
        className="relative -mx-4 -mt-1 flex snap-x snap-mandatory scroll-pl-4 gap-4 overflow-x-auto overscroll-x-contain scroll-smooth px-4 py-1 outline-none [scrollbar-width:none] after:w-[calc(100%-var(--wide)-1rem)] after:shrink-0 focus-visible:[&>[data-front]]:ring-3 focus-visible:[&>[data-front]]:ring-ring motion-reduce:scroll-auto md:-mr-6"
      >
        {slides.map((slide, i) => (
          <li key={slide} data-front={i === front || undefined} onClick={() => show(i)} className={`${SLIDE} snap-start overflow-hidden bg-muted transition-opacity duration-200 not-data-front:cursor-pointer not-data-front:opacity-40 motion-reduce:transition-none`}>
            <img
              src={slideUrl(slide, login)}
              width={1080}
              height={1920}
              {...(i === 0 ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
              alt={`${login}'s ${stats.year} in stars, slide ${i + 1}: ${NAMES[slide].toLowerCase()}`}
              className="size-full object-cover"
            />
          </li>
        ))}
      </ul>
      {slides.length > 1 && (
        <div className={NAME_ROW}>
          {slides.map((slide, i) => (
            <button key={slide} type="button" aria-current={i === front || undefined} onClick={() => show(i)} className="group flex-1 rounded-md text-left text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current]:text-foreground">
              <span className="mb-2 block h-1 rounded-full bg-muted transition-colors group-aria-[current]:bg-foreground" />
              {NAMES[slide]}
            </button>
          ))}
        </div>
      )}
      <Actions slide={slides[front]} number={front + 1} year={year} mine={mine} post={post} />
    </section>
  );
}

const orSay = (work: Promise<void>) => void work.catch(() => toast.error("The picture didn't load. Try again."));

function Actions({ slide, number, year, mine, post }: { slide: SlideId; number: number; year: WrappedYear; mine: boolean; post: string }) {
  const { login, stats } = year;
  const url = slideUrl(slide, login);
  const name = `stard-${login}-${number}-${slide}.png`;
  const playable = slide === "card";
  return (
    <div className="flex h-10 items-center gap-2">
      {playable && (
        <Link to="/run" search={{ me: login, class: stats.starType?.klass }} className={buttonVariants({ size: "lg" })}>
          <Play className="fill-current" /> Play {mine ? "your" : `${login}'s`} card
        </Link>
      )}
      {hasShareSheet() && <Button size="lg" variant={playable || !mine ? "outline" : "default"} onClick={() => orSay(sharePicture(url, name, post))}><Share2 /> Share</Button>}
      <Button size="lg" variant="outline" onClick={() => orSay(savePicture(url, name))}><Download /> Save PNG</Button>
    </div>
  );
}

/** The deck's space while the year is read. */
export function DeckWait() {
  return (
    <div className={DECK}>
      <div className={`hub-wait ${SLIDE}`} />
      <div className={NAME_ROW} />
      <div className="h-10" />
    </div>
  );
}
