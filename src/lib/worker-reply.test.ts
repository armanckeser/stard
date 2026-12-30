import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fetchMatch } from "./game-api";
import { readFinds } from "./finds";
import { fetchPlayer } from "./run";
import { openTeam } from "./saved-team";
import { readYear } from "./wrapped";

// Regression guarded: on a day with more visitors than Cloudflare lets the Worker answer, a screen said
// "Unexpected token '<'" or blamed GitHub, since the answer is a page of Cloudflare's own.

beforeEach(() => {
  vi.stubEnv("TZ", "UTC");
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-15T19:30:00Z") });
  vi.stubGlobal("fetch", async () => new Response("<!DOCTYPE html><title>This website has been temporarily rate limited</title>", { status: 429, headers: { "Content-Type": "text/html" } }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

test.each([
  ["cards", () => fetchPlayer("study-group-abed")],
  ["a saved team", () => openTeam("token")],
  ["a match", () => fetchMatch("greendale/paintball", 1)],
  ["a year of stars", () => readYear("abed")],
  ["early finds", () => readFinds("abed")],
])("%s asked for past the day's limit say so, and when Stard works again", async (_, read) => {
  await expect(read()).rejects.toThrow(/^Stard is over today's limit\. Works again at 12:00\sAM\.$/);
});

test("an answer that is no JSON at all says what couldn't be read, not where parsing stopped", async () => {
  vi.stubGlobal("fetch", async () => new Response("<h1>Bad gateway</h1>", { status: 502 }));
  await expect(fetchPlayer("study-group-troy")).rejects.toThrow("The cards couldn't be read.");
});
