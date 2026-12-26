// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vitest";

/** The page as a browser gives it on http://nas:8080: no crypto.randomUUID, no navigator.clipboard. */
async function openOnPlainHttp() {
  vi.stubGlobal("crypto", { getRandomValues: (bytes: Uint8Array) => bytes.fill(0xff) });
  vi.stubGlobal("navigator", {});
  expect(navigator.clipboard).toBeUndefined();
  vi.resetModules();
  await import("./plain-http");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test("an id made on plain http is a valid version 4 UUID", async () => {
  await openOnPlainHttp();
  expect(crypto.randomUUID()).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
});

test("copying on plain http puts exactly the text on the clipboard", async () => {
  await openOnPlainHttp();
  const copied = new Map<string, string>();
  document.execCommand = () => {
    const event = Object.assign(new Event("copy", { cancelable: true }), { clipboardData: { setData: (type: string, text: string) => copied.set(type, text) } });
    return !document.dispatchEvent(event);
  };

  await navigator.clipboard.writeText("line one\nline two");

  expect(copied.get("text/plain")).toBe("line one\nline two");
  expect(document.querySelectorAll("span")).toHaveLength(0);
});
