import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { findDead, formatDead, mcpPackage, npmName, projectPackages, repoOf } from "./dead.ts";

describe("projectPackages", () => {
  let folder: string;
  beforeEach(async () => { folder = await mkdtemp(path.join(tmpdir(), "stard-dead-")); });
  afterEach(() => rm(folder, { recursive: true, force: true }));

  test("reads package.json and the servers in .mcp.json, once each", async () => {
    await writeFile(path.join(folder, "package.json"), JSON.stringify({ dependencies: { zx: "^8.0.0", mine: "workspace:*" }, devDependencies: { zx: "^8.0.0", vitest: "4" } }));
    await writeFile(path.join(folder, ".mcp.json"), JSON.stringify({ mcpServers: { github: { command: "npx", args: ["-y", "@modelcontextprotocol/server-github"] } } }));
    expect(await projectPackages(folder)).toEqual(["@modelcontextprotocol/server-github", "vitest", "zx"]);
  });

  test("is null in a folder with neither file, and names a broken one", async () => {
    expect(await projectPackages(folder)).toBeNull();
    await writeFile(path.join(folder, "package.json"), "{ nope");
    await expect(projectPackages(folder)).rejects.toThrow("package.json is not valid JSON");
  });
});

test("npmName follows aliases and skips what npm does not host", () => {
  expect(npmName("old", "npm:@scope/new@^2.0.0")).toBe("@scope/new");
  expect(npmName("a", "^1.2.3")).toBe("a");
  for (const spec of ["file:../a", "workspace:*", "git+ssh://git@github.com/a/b.git", "someone/repo", "https://x.test/a.tgz"]) expect(npmName("a", spec)).toBeNull();
});

test("mcpPackage finds the package behind npx, also through cmd on Windows", () => {
  expect(mcpPackage({ command: "npx", args: ["-y", "@scope/server@latest", "/some/path"] })).toBe("@scope/server");
  expect(mcpPackage({ command: "cmd", args: ["/c", "npx", "-y", "server"] })).toBe("server");
  expect(mcpPackage({ command: "docker", args: ["run", "image"] })).toBeNull();
});

test("repoOf reads the forms npm allows", () => {
  for (const url of ["git+https://github.com/google/zx.git", "git@github.com:google/zx.git", "github:google/zx", "google/zx", "https://github.com/google/zx/tree/main/packages/a"]) expect(repoOf(url)).toBe("google/zx");
  expect(repoOf({ url: "https://gitlab.com/a/b" })).toBeNull();
  expect(repoOf(undefined)).toBeNull();
});

describe("findDead", () => {
  const packages: Record<string, { repository?: string; deprecated?: string; released?: string }> = {
    zx: { repository: "google/zx", released: "2026-12-01T00:00:00Z" },
    moved: { repository: "old/home", released: "2026-12-01T00:00:00Z" },
    request: { repository: "request/request", deprecated: "request has been\ndeprecated" },
    fine: { repository: "good/fine" },
    gone: { repository: "deleted/repo" },
    elsewhere: { repository: "codemirror/lang-json", released: "2026-03-02T00:00:00Z" },
  };
  const repos: Record<string, { full_name: string; archived: boolean; pushed_at: string }> = {
    "google/zx": { full_name: "google/zx", archived: true, pushed_at: "2026-12-11T00:00:00Z" },
    "old/home": { full_name: "old/home", archived: true, pushed_at: "2022-01-01T00:00:00Z" },
    "request/request": { full_name: "request/request", archived: false, pushed_at: "2024-01-01T00:00:00Z" },
    "codemirror/lang-json": { full_name: "codemirror/lang-json", archived: true, pushed_at: "2026-04-15T00:00:00Z" },
    "good/fine": { full_name: "good/fine", archived: false, pushed_at: "2026-12-01T00:00:00Z" },
  };
  const sent: { url: string; auth: string | null }[] = [];

  beforeEach(() => {
    sent.length = 0;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      sent.push({ url, auth: new Headers(init?.headers).get("Authorization") });
      const repo = repos[url.replace("https://api.github.com/repos/", "")];
      if (url.startsWith("https://api.github.com/")) return repo ? Response.json(repo) : new Response("", { status: 404 });
      const [name, latest] = url.replace("https://registry.npmjs.org/", "").split("/");
      const found = packages[name];
      if (!found) return new Response("", { status: 404 });
      return Response.json(latest ? found : { time: { created: "2027-01-01T00:00:00Z", modified: "2027-01-01T00:00:00Z", "1.0.0": found.released } });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  test("reports archived and deprecated packages with their replacements, archived first", async () => {
    const report = await findDead(["fine", "gone", "request", "zx"], null);
    expect(report.dead.map((pkg) => [pkg.name, pkg.archived, pkg.deprecated])).toEqual([["zx", true, null], ["request", false, "request has been deprecated"]]);
    expect(report.dead[0].replacements).toContain("sindresorhus/execa");
    expect(report.unread).toEqual([]);
  });

  test("does not call a package dead when only its old repo is", async () => {
    expect((await findDead(["moved", "elsewhere"], null)).dead).toEqual([]);
  });

  test("lists what it could not read instead of calling it alive", async () => {
    const report = await findDead(["fine", "private-thing"], null);
    expect(report.unread).toEqual([{ name: "private-thing", why: "registry.npmjs.org answered 404" }]);
    expect(formatDead(report, true)).toContain("None of the 1 packages are dead");
    expect(formatDead(report, true)).toContain("Not checked (registry.npmjs.org answered 404): private-thing");
  });

  test("still reports a deprecated package when GitHub refuses the read", async () => {
    const npm = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string) => (url.startsWith("https://api.github.com/") ? new Response("", { status: 403 }) : npm(url)));
    const report = await findDead(["request", "zx"], null);
    expect(report.dead.map(({ name }) => name)).toEqual(["request"]);
    expect(report.unread.map(({ name }) => name)).toEqual(["zx"]);
  });

  test("never says a project is fine when every read was refused", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 429 }));
    const text = formatDead(await findDead(["zx"], null), false);
    expect(text).toContain("Could not check any package");
    expect(text).toContain("registry.npmjs.org is limiting requests");
  });

  test("sends the GitHub login to GitHub only", async () => {
    await findDead(["zx"], "secret");
    expect(sent.filter(({ url }) => url.includes("npmjs")).map(({ auth }) => auth)).toEqual([null, null]);
    expect(sent.filter(({ url }) => url.includes("api.github")).map(({ auth }) => auth)).toEqual(["Bearer secret"]);
  });
});
