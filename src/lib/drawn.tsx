import { useHydrated } from "@tanstack/react-router";
import type { ComponentType } from "react";
import { PageShape } from "@/components/page-shape";
import { savedLogin } from "./visitor";

// The build draws a screen for someone who has never been here: no saved name, nothing in the address.
// The browser's first render has to repeat that drawing; the visit's own follows at once. A visit the
// drawing is wrong for never sees it: MARK_VISIT hides it before the first paint.

/** True while a screen has to look as it was drawn. */
export const useDrawn = (): boolean => !useHydrated();

/** `value`, or `drawn` while the screen has to look as it was drawn. */
export function useOnceLive<T>(value: T, drawn: T): T {
  return useDrawn() ? drawn : value;
}

/** The visitor's saved name; none while the screen is as it was drawn. */
export const useSavedLogin = (): string | undefined => useOnceLive(savedLogin(), undefined);

/**
 * A route's screen, marked while it is as the build drew it. The mark sits in the screen, not in the
 * layout, so it goes in the same step in which the screen becomes the visit's own. So does the loading shape
 * that shows in its place to someone the drawing is wrong for.
 */
export function drawnScreen(Screen: ComponentType) {
  return function DrawnScreen() {
    const drawn = useDrawn();
    return <>{drawn && <PageShape />}<div className="contents" data-drawn={drawn ? "" : undefined}><Screen /></div></>;
  };
}

// What of a drawn file is wrong for a visit. Nothing of it shows, and none of its pictures load, until
// the visit's own page takes its place. Where the menu is right, a loading shape stands in for the page.
const OWN = "[data-drawn],main:has([data-drawn])>footer";
const ELSEWHERE = '[data-layout="drawn"],[data-arriving]';

/**
 * A script for the page's head. A visit is "own" when the address asks for something (?ref= only counts
 * where people come from) or this browser keeps anything of Stard's; /dead looks the same for everyone
 * until they ask. It is "elsewhere" when the file was drawn for another address, as 404.html is for
 * any wrong one: there the menu is another page's too. The rule is a <style> of its own, because React puts the
 * attributes of <html> back to its own when it starts over.
 */
export const MARK_VISIT = `(function(d,l){try{
var q=new URLSearchParams(l.search);if(l.pathname!=="/")q.delete("ref");
var here=l.pathname==="/"?d.dataset.drawnAt==="/hub"&&!q.size:d.dataset.drawnAt===l.pathname.replace(/(.)\\/$/,"$1");
var kept=l.pathname!=="/dead"&&Object.keys(localStorage).some(function(k){return k.indexOf("stard")===0});
var rule=!here?${JSON.stringify(`${ELSEWHERE}{display:none}`)}:q.size||kept?${JSON.stringify(`${OWN}{display:none}[data-page-shape]:has(+[data-drawn]){display:block!important}`)}:"";
if(rule)document.head.append(Object.assign(document.createElement("style"),{textContent:rule}))}catch(e){}})(document.documentElement,location);`;
