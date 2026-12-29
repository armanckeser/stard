import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { afterAll, beforeAll, expect, it } from "vitest";
import cliPackage from "../package.json" with { type: "json" };

// Bundles the CLI as `npm run build:cli` does, into a temporary folder, and runs it the way a
// person does. Every case here ends before the CLI reads GitHub or opens a port.
// Regression guarded: `--version` and any mistyped option printed a stack trace (#278), and an
// option or folder that a command doesn't take was ignored without a word.

const cliFolder = fileURLToPath(new URL("..", import.meta.url));
let folder: string;

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "stard-cli-"));
  await build({ configFile: path.join(cliFolder, "vite.config.ts"), logLevel: "silent", build: { outDir: folder } });
}, 120_000);

afterAll(() => rm(folder, { recursive: true, force: true }));

function run(...words: string[]) {
  return new Promise<{ code: number; stdout: string; stderr: string }>((resolve) => {
    const child = execFile(process.execPath, [path.join(folder, "cli.js"), ...words], { cwd: folder, env: { ...process.env, CI: "1" } }, (_, stdout, stderr) =>
      resolve({ code: child.exitCode ?? -1, stdout, stderr }),
    );
  });
}

it.each([["--version"], ["-v"]])("prints only the version for %s", async (option) => {
  expect(await run(option)).toEqual({ code: 0, stdout: `${cliPackage.version}\n`, stderr: "" });
});

it.each([
  [["--help"], ["Usage: npx gh-stard ", "--port <number>", "search [options] <words...>", "dead [options] [folder]", "ABSOLUTELY NO WARRANTY"]],
  [["search", "--help"], ["Usage: npx gh-stard search ", "--refresh", "--limit <n>"]],
  [["dead", "--help"], ["Usage: npx gh-stard dead ", "package-lock.json"]],
])("explains itself for %j", async (words, lines) => {
  const { code, stdout, stderr } = await run(...words);
  expect({ code, stderr }).toEqual({ code: 0, stderr: "" });
  for (const line of lines) expect(stdout).toContain(line);
});

it.each([
  [["--bogus"], "error: unknown option '--bogus'"],
  [["bogus"], "error: unknown command 'bogus'"],
  [["--port"], "error: option '--port <number>' argument missing"],
  [["--port", "0"], "error: option '--port <number>' argument '0' is invalid. It must be a number from 1 to 65535."],
  [["--port", "65536"], "error: option '--port <number>' argument '65536' is invalid. It must be a number from 1 to 65535."],
  [["search"], "error: missing required argument 'words'"],
  [["search", "pdf", "--limit", "0"], "error: option '--limit <n>' argument '0' is invalid. It must be a whole number above 0."],
  [["search", "pdf", "--limit", "--json"], "error: option '--limit <n>' argument '--json' is invalid. It must be a whole number above 0."],
  [["dead", "--limit", "3"], "error: unknown option '--limit'"],
  [["dead", "--port", "80"], "error: unknown option '--port'"],
  [["dead", "one", "two"], "error: too many arguments for 'dead'. Expected 1 argument but got 2."],
])("says what is wrong in one line for %j", async (words, message) => {
  expect(await run(...words)).toEqual({ code: 1, stdout: "", stderr: `${message}\nRun with --help to see the options.\n` });
});

it("checks the folder it runs in when dead names none", async () => {
  const { code, stderr } = await run("dead");
  expect(code).toBe(1);
  expect(stderr).toMatch(/^No package\.json or \.mcp\.json here\./);
});
