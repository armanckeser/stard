import { SITE_ORIGIN } from "./site.ts";
import { WRAPPED_YEAR } from "./wrapped.ts";

// What a shared address says in a link preview and in the browser's tab. The Worker writes these words
// into the page for whoever only reads its tags (worker/src/share.ts), and the app keeps them once it
// runs (src/lib/page-heads.ts), so the two always agree.

/** Marks the words in a page that crawlers read, so the Worker can put a person's own there (/wrapped/<login>). */
export const PAGE_TEXT = "data-page-text";

/** Marks a whole page that is only words: a guide, a post. The app reads it from the page's own file. */
export const CONTENT = "data-content";

export type PreviewWords = { title: string; says: string; alt: string };

export const battleWords = (a: string, b: string, day?: string | null): PreviewWords => ({
  title: `${a} vs ${b} · Stard battle`,
  says: day ? `${a}'s GitHub repos against ${b}'s, as cards. See who won, then pick your own matchup.` : `${a}'s GitHub repos against ${b}'s, as cards. Watch the battle or start your own.`,
  alt: day ? `${a} and ${b}, each with a team of repo cards, and the winner of the battle marked in gold` : `${a} and ${b}, each with a team of repo cards, facing each other`,
});

export const runWords = (login?: string): PreviewWords => ({
  title: login ? `Play Stard with ${login}'s stars` : "Play Stard with your GitHub stars",
  says: `Build a team from ${login ? `${login}'s` : "your"} GitHub stars and fight other teams. 5 wins finishes a run, 3 losses ends one. No sign-in.`,
  alt: login ? `${login}'s trainer beside four of their repos as cards, under the words Play Stard` : "A blank card of each cost, 1 to 5 gold, under the words Play Stard",
});

export const findsWords = (login: string): PreviewWords => ({
  title: `${login}'s early finds on GitHub`,
  says: `The repos ${login} starred before most people did, and how each grew after. See yours: any username, no sign-in.`,
  alt: `The young repos ${login} starred, as lines that climb after the day of the star`,
});

export const wrappedTitle = (login?: string) => (login ? `${login}'s ${WRAPPED_YEAR} in GitHub stars · Stard` : `GitHub Wrapped ${WRAPPED_YEAR} for your stars · Stard`);

export const wrappedAddress = (login?: string) => `${SITE_ORIGIN}/wrapped${login ? `/${login}` : ""}`;
