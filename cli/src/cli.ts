import { execFile, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { serve } from "@hono/node-server";
import { Command, InvalidArgumentError } from "commander";
import { createGitHubClient, GitHubError, type GitHubClient } from "../../server/github.ts";
import { LOCAL_APP_SIGNATURE, type PingResponse } from "../../src/lib/local-api.ts";
import { defaultHome, HOME_ENV } from "./backup-store.ts";
import { findDead, formatDead, formatOldVersions, oldVersions, projectPackages } from "./dead.ts";
import { BackupFailedError, launch } from "./launch.ts";
import { buildIndex, formatResults, readIndex, saveIndex, searchStars, isStale } from "./search.ts";

// `npx github-stars-organizer`: serves the app on 127.0.0.1 with the user's own
// GitHub login, opens it, and stops on Ctrl-C. The data lives in the browser,
// keyed to this origin, which is why the port is fixed rather than random.

const DEFAULT_PORT = 5185;
const HIGHEST_PORT = 65535;
const EXIT_FAILURE = 1;

const SOURCE_URL = "https://github.com/armanckeser/stard";

// The GPL's recommended notice for interactive programs, shown at every start.
const NOTICE = `Stard v${__APP_VERSION__}  Copyright (C) 2026 Armanc Keser
Free software under the GNU AGPL v3 or later, with ABSOLUTELY NO WARRANTY.
Source, license and bundled licenses: ${SOURCE_URL}
Not affiliated with or endorsed by GitHub.`;

// Printed once on quit, after the user has had a session with the organizer.
const STAR_ASK = `If Stard saved you some sorting, a star on GitHub helps other people find the project: ${SOURCE_URL}`;

const ABOUT = `Opens Stard on http://127.0.0.1:${DEFAULT_PORT} using your GitHub
login from the gh CLI (or GITHUB_TOKEN, if set). Tags, ratings and notes are
saved in this browser; Lists and unstars are written to GitHub.`;

const PRIVACY = `
Before opening, it backs up your stars and Lists to
~/.github-stars-organizer/backups (set ${HOME_ENV} to move it).
It talks only to api.github.com, with your token; dead also asks
registry.npmjs.org about each package. Nothing else is sent anywhere.

${NOTICE}`;

const ABOUT_SEARCH = `Prints the stars that match any of the words (name, topics, Lists,
description), with each repo's Lists, its last release, and whether it is
archived or quiet (no push in 6 months). It reads a copy of your stars kept on
disk and refreshes it from GitHub once a day, or now with --refresh. For coding
agents: check the user's stars before suggesting a library or tool.`;

const ABOUT_DEAD = `Checks a project instead of your stars: which npm packages in its
package.json and .mcp.json come from an archived repo or are deprecated, and
what to use now. It also lists the versions in package-lock.json that are no
longer supported, and which of your packages brought them in. It changes
nothing and works without a GitHub login.`;

class CliError extends Error {}

async function findToken(): Promise<string | null> {
  const fromEnv = process.env.GITHUB_TOKEN?.trim();
  if (fromEnv) return fromEnv;
  try {
    const { stdout } = await promisify(execFile)("gh", ["auth", "token"]);
    return stdout.trim() || null;
  } catch {
    return null; // Not installed, or not logged in.
  }
}

async function resolveToken(): Promise<string> {
  const token = await findToken();
  if (token) return token;
  throw new CliError("No GitHub login found. Run `gh auth login` (or set GITHUB_TOKEN) and try again.");
}

async function signedInAs(github: GitHubClient): Promise<string> {
  try {
    const data = await github.graphql<{ viewer: { login: string } }>("{ viewer { login } }");
    return data.viewer.login;
  } catch (error) {
    throw new CliError(`GitHub rejected the token: ${error instanceof Error ? error.message : error}`);
  }
}

type PortState = "free" | "ours" | "taken";

async function checkPort(port: number): Promise<PortState> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/local/ping`, { signal: AbortSignal.timeout(1000) });
    const body = (await response.json().catch(() => null)) as PingResponse | null;
    return body?.app === LOCAL_APP_SIGNATURE ? "ours" : "taken";
  } catch (error) {
    const code = (error as { cause?: { code?: string } }).cause?.code;
    return code === "ECONNREFUSED" ? "free" : "taken";
  }
}

function openBrowser(url: string) {
  const [command, args] =
    process.platform === "darwin" ? ["open", [url]]
    : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]]
    : ["xdg-open", [url]];
  const child = spawn(command, args, { stdio: "ignore", detached: true });
  // A missing xdg-open (a server, WSL, a container) fails asynchronously; the
  // address is already printed, so there is nothing more to do.
  child.on("error", () => undefined);
  child.unref();
}

function wholeNumber(value: string, highest = Infinity): number {
  const number = Number(value);
  if (Number.isInteger(number) && number >= 1 && number <= highest) return number;
  throw new InvalidArgumentError(highest === Infinity ? "It must be a whole number above 0." : `It must be a number from 1 to ${highest}.`);
}

async function search(words: string[], options: { refresh?: boolean; json?: boolean; limit?: number }) {
  const query = words.join(" ").trim();
  if (!query) throw new CliError("Say what to look for, e.g. `npx gh-stard search pdf parser`.");
  const home = defaultHome();
  const now = new Date();
  let index = await readIndex(home);
  if (options.refresh || isStale(index, now.getTime())) {
    const github = createGitHubClient(await resolveToken());
    // stderr, so --json output stays parseable.
    console.error("Reading your stars and Lists from GitHub (once a day; about 40 seconds for 500 stars)...");
    index = await buildIndex(github, await signedInAs(github), now);
    await saveIndex(home, index);
  }
  const results = searchStars(index!.stars, query, options.limit);
  if (options.json) {
    console.log(JSON.stringify({ login: index!.login, refreshedAt: index!.refreshedAt, results }, null, 2));
    return;
  }
  if (!results.length) {
    console.log(`None of @${index!.login}'s ${index!.stars.length} stars match "${query}".`);
    return;
  }
  console.log(formatResults(results, now.getTime()));
}

async function dead(folder: string, options: { json?: boolean }) {
  const [names, versions] = await Promise.all([projectPackages(folder), oldVersions(folder)]).catch((error: unknown) => {
    throw new CliError(error instanceof Error ? error.message : String(error));
  });
  if (!names) throw new CliError("No package.json or .mcp.json here. Run this in your project's folder. To check your GitHub stars: https://stard.armanckeser.com/dead");
  if (!names.length) {
    console.log(options.json ? JSON.stringify({ checked: 0, dead: [], unread: [], oldVersions: versions }) : `This package.json names no npm packages.\n\n${formatOldVersions(versions, [])}`);
    return;
  }
  const token = await findToken();
  const report = await findDead(names, token);
  console.log(options.json ? JSON.stringify({ ...report, oldVersions: versions }, null, 2) : `${formatDead(report, token !== null)}\n\n${formatOldVersions(versions, report.dead)}`);
}

async function openApp({ port, open }: { port: number; open: boolean }) {
  console.log(`${NOTICE}\n`);
  const url = `http://127.0.0.1:${port}`;
  const shouldOpen = open && !process.env.CI;

  const portState = await checkPort(port);
  if (portState === "ours") {
    console.log(`Stard is already running at ${url}`);
    if (shouldOpen) openBrowser(url);
    return;
  }
  if (portState === "taken") throw new CliError(`Port ${port} is in use by something else. Try --port ${port + 1}.`);

  const token = await resolveToken();
  const github = createGitHubClient(token);
  const login = await signedInAs(github);
  const appDir = fileURLToPath(new URL("./app/", import.meta.url));
  console.log(`Signed in as ${login}. Backing up your stars and Lists before anything else...`);
  const { app, store, launchBackup } = await launch({ github, token, login, home: defaultHome(), appDir, port });
  console.log(`Backed up ${launchBackup.stars} stars and ${launchBackup.lists} Lists to ${store.directory}`);

  const server = serve({ fetch: app.fetch, hostname: "127.0.0.1", port }, () => {
    console.log(`Stard at ${url} (Ctrl-C to quit)`);
    if (shouldOpen) openBrowser(url);
  });
  server.on("error", (error: NodeJS.ErrnoException) => {
    console.error(error.code === "EADDRINUSE" ? `Port ${port} is in use. Try --port ${port + 1}.` : error.message);
    process.exit(EXIT_FAILURE);
  });
  process.on("SIGINT", () => {
    console.log(`
${STAR_ASK}`);
    server.close();
    process.exit(0);
  });
}

const program = new Command("npx gh-stard")
  .description(ABOUT)
  .version(__APP_VERSION__, "-v, --version", "Print the version.")
  .helpOption("-h, --help", "Show this message.")
  .showHelpAfterError("Run with --help to see the options.")
  // A command takes only its own options, so `dead --port 80` is an error rather than ignored.
  .enablePositionalOptions()
  .option("--port <number>", "Serve on another port. Each port keeps its own saved data.", (value) => wholeNumber(value, HIGHEST_PORT), DEFAULT_PORT)
  .option("--no-open", "Print the address without opening a browser.")
  .addHelpText("after", PRIVACY)
  // The words left over are a mistyped command; commander would only say "too many arguments".
  .allowExcessArguments()
  .action(async (options: { port: number; open: boolean }, command: Command) => {
    if (command.args.length) command.error(`error: unknown command '${command.args[0]}'`);
    await openApp(options);
  });

program
  .command("search")
  .summary("Search your stars.")
  .description(ABOUT_SEARCH)
  .argument("<words...>", "What to look for, e.g. pdf parser.")
  .option("--refresh", "Read your stars from GitHub again first.")
  .option("--json", "Print JSON.")
  .option("--limit <n>", "Print at most this many repos.", (value) => wholeNumber(value))
  .action(search);

program
  .command("dead")
  .summary("Find the dead npm packages in a project.")
  .description(ABOUT_DEAD)
  .argument("[folder]", "The project's folder.", ".")
  .allowExcessArguments(false) // Commands inherit the setting above.
  .option("--json", "Print JSON.")
  .action(dead);

program.parseAsync().catch((error: unknown) => {
  const expected = error instanceof CliError || error instanceof BackupFailedError || error instanceof GitHubError;
  console.error(expected ? error.message : error);
  process.exit(EXIT_FAILURE);
});
