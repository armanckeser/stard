// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it } from "vitest";
import { MARK_VISIT } from "./drawn";

// The script in every page's head. Regression guarded: the front page for strangers flashing before a
// returning visitor's own, or before the person a link names.

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = `<div id="layout" data-layout="drawn"><nav id="menu"></nav><main><div id="screen" data-drawn></div></main></div>`;
});
afterEach(() => document.head.replaceChildren());

function open(address: string, drawnAt: string) {
  document.documentElement.dataset.drawnAt = drawnAt;
  // The script reads the page's address; this hands it one.
  new Function("location", MARK_VISIT)(new URL(address, "https://stard.armanckeser.com"));
  const shown = (element: Element | null): boolean => !element || (getComputedStyle(element).display !== "none" && shown(element.parentElement));
  return { menu: shown(document.getElementById("menu")), screen: shown(document.getElementById("screen")) };
}

it.each([
  { who: "a stranger", address: "/hub", drawnAt: "/hub", shows: { menu: true, screen: true } },
  { who: "a stranger at the bare address, which is Home", address: "/", drawnAt: "/hub", shows: { menu: true, screen: true } },
  { who: "a stranger from a post", address: "/finds?ref=ig-1", drawnAt: "/finds", shows: { menu: true, screen: true } },
  { who: "someone a link is about", address: "/hub?user=abed", drawnAt: "/hub", shows: { menu: true, screen: false } },
  { who: "a List, whose file was drawn for another address", address: "/list/1", drawnAt: "/no-such-page", shows: { menu: false, screen: false } },
  { who: "a card's ?user= link, which opens the stars and not Home", address: "/?user=abed", drawnAt: "/hub", shows: { menu: false, screen: false } },
])("shows $who what the file was drawn for, or nothing", ({ address, drawnAt, shows }) => {
  expect(open(address, drawnAt)).toEqual(shows);
});

it("hides Home for strangers from a visitor with a saved name, and keeps the menu", () => {
  localStorage.setItem("stard.hub.login", "abed");
  expect(open("/hub", "/hub")).toEqual({ menu: true, screen: false });
});

it("shows /dead at once to everyone, since it is the same until someone asks", () => {
  localStorage.setItem("stard.hub.login", "abed");
  expect(open("/dead", "/dead")).toEqual({ menu: true, screen: true });
});
