// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ShareButton } from "./share-buttons";

const TEXT = "abed beat troy & won";
const URL_SHARED = "https://stard.example/battle?a=abed&b=troy&d=2026-11-01&play=1";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "share");
});

const show = () => {
  render(<ShareButton text={TEXT} url={URL_SHARED} className="" />);
  fireEvent.click(screen.getByRole("button", { name: "Share" }));
};

// Regression guarded: a battle link's "&b=" and "&d=" read as more of the post box's own fields, cutting the link short.
it.each([
  ["X", "https://x.com/intent/post", { text: TEXT, url: URL_SHARED }],
  ["Bluesky", "https://bsky.app/intent/compose", { text: `${TEXT} ${URL_SHARED}` }],
  ["Threads", "https://www.threads.com/intent/post", { text: TEXT, url: URL_SHARED }],
  ["LinkedIn", "https://linkedin.com/shareArticle", { url: URL_SHARED, mini: "true" }],
  ["WhatsApp", "https://api.whatsapp.com/send", { text: `${TEXT} ${URL_SHARED}` }],
  ["Telegram", "https://t.me/share/url", { text: TEXT, url: URL_SHARED }],
])("opens %s with the whole link and the words filled in", async (network, address, fields) => {
  show();
  const link = new URL((await screen.findByRole("menuitem", { name: network }) as HTMLAnchorElement).href);
  expect(link.origin + link.pathname).toBe(address);
  expect(Object.fromEntries(link.searchParams)).toEqual(fields);
});

it("opens the phone's own share sheet instead of the menu", () => {
  const shared: ShareData[] = [];
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
  Object.assign(navigator, { share: async (data: ShareData) => void shared.push(data) });
  show();
  expect(shared).toEqual([{ text: TEXT, url: URL_SHARED }]);
  expect(screen.queryByRole("menu")).toBeNull();
});
