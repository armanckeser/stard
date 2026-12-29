import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

// Bundles the CLI the way `npm run build:cli` does, into a temporary folder,
// so the test runs the current source without depending on an earlier build.
const run = promisify(execFile);
const cliDir = fileURLToPath(new URL("..", import.meta.url));
let outDir: string;
let cli: string;
let version: string;

beforeAll(async () => {
  outDir = await mkdtemp(path.join(tmpdir(), "stard-cli-args-"));
  await build({
    configFile: path.join(cliDir, "vite.config.ts"),
    logLevel: "silent",
    build: { outDir, emptyOutDir: true },
  });
  cli = path.join(outDir, "cli.js");
  version = (JSON.parse(await readFile(path.join(cliDir, "package.json"), "utf8")) as { version: string }).version;
}, 120_000);

afterAll(() => rm(outDir, { recursive: true, force: true }));

async function runCli(...args: string[]) {
  try {
    const { stdout, stderr } = await run(process.execPath, [cli, ...args], { env: { ...process.env, CI: "1" } });
    return { code: 0, stdout, stderr };
  } catch (error) {
    const e = error as { code?: number; stdout?: string; stderr?: string };
    return { code: e.code ?? 1, stdout: e.stdout ?? "", stderr: e.stderr ?? "" };
  }
}

describe("command line options", () => {
  test("--version prints the package version and exits cleanly", async () => {
    const result = await runCli("--version");
    expect(result.code).toBe(0);
    expect(result.stdout.trim()).toBe(version);
    expect(result.stderr).toBe("");
  });

  test("an unknown option prints one line and the help text, without a stack trace", async () => {
    const result = await runCli("--bogus");
    expect(result.code).toBe(1);
    expect(result.stdout).toBe("");
    const lines = result.stderr.trimEnd().split("\n");
    expect(lines[0]).toMatch(/^Unknown option '--bogus'\./);
    expect(result.stderr).toContain("Usage: npx gh-stard");
    expect(result.stderr).not.toMatch(/\n\s+at /);
    expect(result.stderr).not.toContain("TypeError");
  });

  test("--help still prints the help text", async () => {
    const result = await runCli("--help");
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Usage: npx gh-stard");
  });
});
