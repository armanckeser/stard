// @vitest-environment happy-dom
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, expect, it } from "vitest";
import { UsernameForm } from "@/components/username-form";
import { KEEP_EARLY_NAME, savedLogin } from "./visitor";

// Regression guarded: a name sent before the app had started opened that person's page but was forgotten,
// so every other page asked for it again or showed the example's stars.

beforeAll(() => { new Function(KEEP_EARLY_NAME)(); });
beforeEach(() => localStorage.clear());

/** Sends the form as the build drew it, with none of the app's own handlers. */
function sendDrawn(form: { other?: boolean }, typed: string) {
  document.body.innerHTML = renderToStaticMarkup(<UsernameForm page="/hub" action="Go" onPick={() => {}} {...form} />);
  document.querySelector("input")!.value = typed;
  document.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}

it.each([["abed-nadir", "abed-nadir"], [" @Abed-Nadir ", "Abed-Nadir"], ["not a name", undefined], ["", undefined]])("a visitor's own name %j sent early is kept as %j", (typed, kept) => {
  sendDrawn({}, typed);
  expect(savedLogin()).toBe(kept);
});

it("someone else's name, looked up early, is not kept as the visitor's own", () => {
  sendDrawn({ other: true }, "troy-barnes");
  expect(savedLogin()).toBeUndefined();
});
