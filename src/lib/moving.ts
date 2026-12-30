import type { AnyRouter, ParsedLocation } from "@tanstack/react-router";
import { whereIs } from "./navigation";

// Moving between pages: the old page fades into the new one, and a keyboard or a screen reader goes on
// from the new page's heading.

type Move = { fromLocation?: ParsedLocation; toLocation: ParsedLocation; pathChanged: boolean };

/** Pages with a 3D board: a picture of one takes longer to make than the fade it is for. */
const hasBoard = ({ pathname }: ParsedLocation) => ["home", "play"].includes(whereIs(pathname)?.job.id ?? "");

const fades = ({ fromLocation, toLocation, pathChanged }: Move) =>
  pathChanged && fromLocation !== undefined && !hasBoard(fromLocation) && !hasBoard(toLocation) && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The router's `defaultViewTransition`. A browser that can't be told which moves fade fades none: it would fade every key typed into a filter, too. */
export const pageFade = typeof CSS !== "undefined" && CSS.supports("selector(:active-view-transition-type(a))") ? { types: (move: Move) => (fades(move) ? ["page"] : (false as const)) } : false;

/** Puts focus on each new page's heading, unless the page put it somewhere itself. The first page is left as the browser opened it. */
export function focusNewPages(router: AnyRouter): void {
  router.subscribe("onRendered", ({ fromLocation, pathChanged }) => {
    if (!fromLocation || !pathChanged) return;
    const main = document.querySelector("main");
    const heading = main?.querySelector("h1");
    if (!heading || main?.querySelector(":focus")) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  });
}
