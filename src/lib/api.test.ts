import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { apiRefreshHealth } from "./api";

// The server scores in the background, so the browser has to ask until the job settles.
const answers = (...jobs: object[]) => {
  const fetch = vi.fn(async () => Response.json(jobs.shift()));
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("waits for the server's scoring to end and passes on how far it is", async () => {
  answers({ status: "running", scored: 0, total: 0 }, { status: "running", scored: 20, total: 40 }, { status: "done", scored: 40, total: 40 });
  const seen: number[] = [];
  const result = apiRefreshHealth("missing", ({ scored }) => seen.push(scored));
  await vi.runAllTimersAsync();
  expect(await result).toEqual({ scored: 40, total: 40 });
  expect(seen).toEqual([20, 40]);
});

it("fails with GitHub's reason when scoring stopped", async () => {
  answers({ status: "running", scored: 0, total: 0 }, { status: "error", scored: 0, total: 40, error: "Bad credentials" });
  const result = expect(apiRefreshHealth("missing", () => {})).rejects.toThrow("Bad credentials");
  await vi.runAllTimersAsync();
  await result;
});

it("asks for every repo again only when told to", async () => {
  const fetch = answers({ status: "done", scored: 1, total: 1 });
  await apiRefreshHealth("all", () => {});
  expect(fetch).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ body: JSON.stringify({ force: true }) }));
});
