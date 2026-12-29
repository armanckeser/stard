import { SITE_ORIGIN } from "../../server/site";
import { DEMO } from "./demo";

// What each of the app's addresses tells search engines and link previews: its title, its description
// and its own address. A page people don't search for shares the front page's.

type Words = { title: string; description: string };

const FRONT: Words = {
  title: "Stard: find the dead repos in your GitHub stars",
  description: "Type a GitHub username to see which starred repos were archived and what to use now. Then sort your stars into Lists. Free, open source, no sign-in.",
};

const PAGES: Record<string, Words> = {
  "/dead": {
    title: "Dead GitHub stars checker: find archived repos · Stard",
    description: "Type a GitHub username to see which starred repos were archived, and live replacements to switch to. Free, open source, no sign-in.",
  },
  "/organize": {
    title: "Organize your GitHub stars into Lists · Stard",
    description: "Sort your GitHub stars into Lists with tags, notes and 1 to 5 ratings, and find the dead repos. Free and open source: run with npx or self-host with Docker.",
  },
  "/run": {
    title: "Play a card battle with your GitHub stars · Stard",
    description: "Every repo you starred becomes a card. Build a team and fight other teams: 5 wins finishes a run, 3 losses ends one. Type any GitHub username, no sign-in.",
  },
  "/play": {
    title: "Card games made from your GitHub stars · Stard",
    description: "Every repo you starred is a card. Build a team and fight other developers', or battle a friend. Type any GitHub username, no sign-in.",
  },
  "/compose": {
    title: "GitHub profile README cards from your stars · Stard",
    description: "Cards for your GitHub profile README: your top four repos, short reviews and your Lists. Copy the Markdown into your profile. Type a username, no sign-in.",
  },
  "/finds": {
    title: "Early finds: GitHub repos you starred first · Stard",
    description: "See which young repos you starred before they took off, and how many people came after you. Type any GitHub username, no sign-in.",
  },
  "/explore": {
    title: "Your taste in GitHub stars, one dot each · Stard",
    description: "Every star you gave, one dot each: which language you left, what each year was about, and which big repos died. Type any GitHub username, no sign-in.",
  },
};

const tagsFor = ({ title, description }: Words) => [
  { title },
  { name: "description", content: description },
  { property: "og:type", content: "website" },
  { property: "og:title", content: title },
  { property: "og:description", content: description },
  { property: "og:image:width", content: "1200" },
  { property: "og:image:height", content: "630" },
  { property: "og:image:alt", content: "Find the dead repos in your GitHub stars. Repo creatures climb out of their graves on a 3D board." },
  { name: "twitter:card", content: "summary_large_image" },
  { name: "twitter:title", content: title },
  { name: "twitter:description", content: description },
  // Link previews need whole addresses, and your own copy has none to give.
  ...(DEMO ? [{ property: "og:image", content: `${SITE_ORIGIN}/og.jpg` }] : []),
];

/** The tags of a page that names none of its own. */
export const FRONT_TAGS = tagsFor(FRONT);

/** A route's `head`: `path` is the address search engines should keep for it, and `title` the tab's when the page is about someone. */
export const pageHead = (path: string, title?: string) => ({
  meta: [...tagsFor(PAGES[path] ?? FRONT), ...(DEMO ? [{ property: "og:url", content: SITE_ORIGIN + path }] : []), ...(title ? [{ title }] : [])],
  links: DEMO ? [{ rel: "canonical", href: SITE_ORIGIN + path }] : [],
});
