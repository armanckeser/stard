import { readFile } from "node:fs/promises";
import path from "node:path";
import REPLACEMENTS from "../../src/data/replacements.json";

// `npx github-stars-organizer dead`: which of a project's npm packages come from an archived
// repo or are marked deprecated, and what to use now. Reads package.json, and .mcp.json, where
// AI tools list the npm packages they start. A package can be fine while the version a project
// installed is not, so package-lock.json, where npm keeps each version's deprecation, is read too.

const NPM_URL = "https://registry.npmjs.org";
const GITHUB_URL = "https://api.github.com";
const PARALLEL = 10;
const NOTE_CHARS = 200;
// A release this long after the repo's last push means the package moved to another repo and
// kept its old address, as many packages in monorepos do.
const MOVED_AFTER_MS = 90 * 86_400_000;
// Archived on GitHub, yet not dead: moved to another host, or declared finished by the author.
// GitHub has no field for either, so their READMEs are the only source. Owners or repos, lowercase.
const NOT_DEAD = new Set(["codemirror", "lezer-parser", "prosemirror", "marijnh", "image-size/image-size", "kentcdodds/cross-env"]);

export type DeadPackage = {
  name: string;
  repo: string | null;
  archived: boolean;
  /** The maintainers' own deprecation message, on one line. */
  deprecated: string | null;
  replacements: string[];
};

/** An installed version npm marks deprecated, and the project's own package that needs it. */
export type OldVersion = { name: string; version: string; deprecated: string; broughtBy: string | null };

export type DeadReport = { checked: number; dead: DeadPackage[]; unread: { name: string; why: string }[] };

type Manifest = { dependencies?: Record<string, string>; devDependencies?: Record<string, string>; optionalDependencies?: Record<string, string> };
type LockEntry = Manifest & { version?: string; deprecated?: string; peerDependencies?: Record<string, string> };
type McpConfig = { mcpServers?: Record<string, { command?: string; args?: string[] }> };

const PACKAGE_NAME = /^(@[a-z0-9~-][\w.~-]*\/)?[a-z0-9~-][\w.~-]*$/i;

async function readJson<T>(file: string): Promise<T | null> {
  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch {
    return null;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`${file} is not valid JSON.`);
  }
}

/** The npm name behind a package.json entry, or null for a local, git or URL dependency. */
export function npmName(name: string, spec: string): string | null {
  if (spec.startsWith("npm:")) return withoutVersion(spec.slice(4));
  return /^(file|link|workspace|portal|patch|git|github|https?)[:+]|\//.test(spec) ? null : name;
}

function withoutVersion(spec: string): string {
  const at = spec.indexOf("@", 1);
  return at === -1 ? spec : spec.slice(0, at);
}

/** The package an MCP server starts with: the first plain argument after npx's own flags. */
export function mcpPackage(server: { command?: string; args?: string[] }): string | null {
  const words = [server.command ?? "", ...(server.args ?? [])];
  const npx = words.findIndex((word) => /(^|[\\/])(npx|bunx)(\.cmd)?$/.test(word));
  if (npx === -1) return null;
  const name = withoutVersion(words.slice(npx + 1).find((word) => !word.startsWith("-")) ?? "");
  return PACKAGE_NAME.test(name) ? name : null;
}

/** Every npm package the project names, or null when the folder has neither file. */
export async function projectPackages(folder: string): Promise<string[] | null> {
  const manifest = await readJson<Manifest>(path.join(folder, "package.json"));
  const mcp = await readJson<McpConfig>(path.join(folder, ".mcp.json"));
  if (!manifest && !mcp) return null;
  const entries = Object.entries({ ...manifest?.optionalDependencies, ...manifest?.devDependencies, ...manifest?.dependencies });
  const names = [...entries.map(([name, spec]) => npmName(name, spec)), ...Object.values(mcp?.mcpServers ?? {}).map(mcpPackage)];
  return [...new Set(names.filter((name): name is string => Boolean(name)))].sort();
}

/** Deprecated versions in package-lock.json, or null when there is no lockfile from npm 7 or newer. */
export async function oldVersions(folder: string): Promise<OldVersion[] | null> {
  const packages = (await readJson<{ packages?: Record<string, LockEntry> }>(path.join(folder, "package-lock.json")))?.packages;
  if (!packages) return null;
  // Node's own lookup: the nearest node_modules on the way up.
  const locate = (from: string, name: string): string | null => {
    for (let at = from; ; at = at.slice(0, Math.max(0, at.lastIndexOf("/node_modules/")))) {
      const key = `${at ? `${at}/` : ""}node_modules/${name}`;
      if (packages[key]) return key;
      if (!at) return null;
    }
  };
  const broughtBy = new Map<string, string | null>();
  const queue: string[] = [];
  const visit = (key: string | null, by: string | null) => {
    if (!key || broughtBy.has(key)) return;
    broughtBy.set(key, by);
    queue.push(key);
  };
  // The project itself is "", and each workspace is its folder.
  for (const [key, own] of Object.entries(packages)) {
    if (key.includes("node_modules/")) continue;
    for (const name of Object.keys({ ...own.dependencies, ...own.devDependencies, ...own.optionalDependencies, ...own.peerDependencies })) visit(locate(key, name), null);
  }
  for (let key = queue.shift(); key; key = queue.shift()) {
    const { dependencies, optionalDependencies, peerDependencies } = packages[key];
    for (const name of Object.keys({ ...dependencies, ...optionalDependencies, ...peerDependencies })) visit(locate(key, name), broughtBy.get(key) ?? nameAt(key));
  }
  return Object.entries(packages)
    .filter(([key, { deprecated }]) => key && deprecated)
    .map(([key, { version, deprecated }]) => ({ name: nameAt(key), version: version ?? "", deprecated: oneLine(deprecated!), broughtBy: broughtBy.get(key) ?? null }))
    .sort((a, b) => Number(a.broughtBy !== null) - Number(b.broughtBy !== null) || a.name.localeCompare(b.name));
}

function nameAt(key: string): string {
  return key.slice(key.lastIndexOf("node_modules/") + "node_modules/".length);
}

/** Text from strangers, printed in a terminal: one line, no control characters. */
function oneLine(text: string): string {
  return String(text).replace(/[\s\p{Cc}]+/gu, " ").trim().slice(0, NOTE_CHARS);
}

/** "owner/name" from the forms npm allows in `repository`, or null when the code is not on GitHub. */
export function repoOf(repository: string | { url?: string } | undefined): string | null {
  const url = (typeof repository === "string" ? repository : repository?.url) ?? "";
  const found = /github(?:\.com)?[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[#/].*)?$/.exec(url) ?? /^([\w.-]+)\/([\w.-]+)$/.exec(url);
  return found ? `${found[1]}/${found[2]}` : null;
}

class HttpError extends Error {
  readonly status: number;
  constructor(host: string, status: number) {
    super(status === 403 || status === 429 ? `${host} is limiting requests, try again later` : `${host} answered ${status}`);
    this.status = status;
  }
}

async function getJson<T>(url: string, headers: Record<string, string> = {}): Promise<T> {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new HttpError(new URL(url).hostname, response.status);
  return (await response.json()) as T;
}

function isKnownAlive(fullName: string): boolean {
  const repo = fullName.toLowerCase();
  return repo !== "codemirror/codemirror5" && (NOT_DEAD.has(repo) || NOT_DEAD.has(repo.split("/")[0]));
}

async function check(name: string, token: string | null): Promise<DeadPackage | null> {
  const npmPath = `${NPM_URL}/${name.replace("/", "%2f")}`;
  const latest = await getJson<{ repository?: string | { url?: string }; deprecated?: string }>(`${npmPath}/latest`);
  const repo = repoOf(latest.repository);
  const deprecated = latest.deprecated ? oneLine(latest.deprecated) : null;
  let archived = false;
  let currentName = repo;
  if (repo) {
    const github = await getJson<{ full_name: string; archived: boolean; pushed_at: string }>(`${GITHUB_URL}/repos/${repo}`, {
      Accept: "application/vnd.github+json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }).catch((error: unknown) => {
      // A deleted or private repo says nothing about the package, and npm's own word is enough
      // for a deprecated one. Any other failure is ours to report.
      if (deprecated || (error instanceof HttpError && error.status === 404)) return null;
      throw error;
    });
    currentName = github?.full_name ?? repo;
    if (github?.archived && !isKnownAlive(github.full_name)) {
      const { time } = await getJson<{ time: Record<string, string> }>(npmPath);
      const lastRelease = Math.max(...Object.entries(time).filter(([key]) => key !== "created" && key !== "modified").map(([, at]) => Date.parse(at)));
      archived = lastRelease - Date.parse(github.pushed_at) < MOVED_AFTER_MS;
    }
  }
  if (!archived && !deprecated) return null;
  const known = REPLACEMENTS as Record<string, { name: string }[]>;
  const replacements = known[`npm:${name}`] ?? known[(currentName ?? "").toLowerCase()] ?? known[(repo ?? "").toLowerCase()] ?? [];
  return { name, repo: currentName, archived, deprecated, replacements: replacements.map((pick) => pick.name) };
}

export async function findDead(names: string[], token: string | null): Promise<DeadReport> {
  const dead: DeadPackage[] = [];
  const unread: DeadReport["unread"] = [];
  const queue = [...names];
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let name = queue.shift(); name; name = queue.shift()) {
        try {
          const found = await check(name, token);
          if (found) dead.push(found);
        } catch (error) {
          unread.push({ name, why: error instanceof HttpError ? error.message : "no connection" });
        }
      }
    }),
  );
  const byName = (a: DeadPackage, b: DeadPackage) => Number(b.archived) - Number(a.archived) || a.name.localeCompare(b.name);
  return { checked: names.length, dead: dead.sort(byName), unread: unread.sort((a, b) => a.name.localeCompare(b.name)) };
}

/** The installed versions to leave behind, without the packages the report already calls dead. */
export function formatOldVersions(versions: OldVersion[] | null, dead: DeadPackage[]): string {
  if (!versions) return "Installed versions not checked: there is no package-lock.json from npm 7 or newer here.";
  const known = new Set(dead.map(({ name }) => name));
  const rest = versions.filter(({ name }) => !known.has(name));
  if (!rest.length && versions.length) return "No other installed version is marked deprecated in package-lock.json.";
  if (!rest.length) return "No installed version is marked deprecated in package-lock.json.";
  const lines = [`${rest.length} installed ${rest.length === 1 ? "version is" : "versions are"} no longer supported (package-lock.json)`];
  for (const { name, version, deprecated, broughtBy } of rest) if (!broughtBy) lines.push("", `${name}@${version} · in your package.json`, `  The maintainers say: "${deprecated}"`);
  // One line per package to update: a single old one can bring in twenty.
  const guests = new Map<string, Set<string>>();
  for (const { name, version, broughtBy } of rest) if (broughtBy) guests.set(broughtBy, (guests.get(broughtBy) ?? new Set()).add(`${name}@${version}`));
  if (guests.size) lines.push("", "Brought in by your other packages. Update these:");
  for (const [host, brought] of guests) lines.push(`  ${host} · brings ${[...brought].join(", ")}`);
  return lines.join("\n");
}

/** For a person or an agent to read: each dead package, why, and what to use now. */
export function formatDead({ checked, dead, unread }: DeadReport, signedIn: boolean): string {
  const read = checked - unread.length;
  const lines = [read === 0 && checked > 0 ? "Could not check any package" : dead.length ? `${dead.length} of ${read} packages are dead` : `None of the ${read} packages are dead`];
  for (const { name, repo, archived, deprecated, replacements } of dead) {
    lines.push("", `${name} · ${archived ? "ARCHIVED" : "DEPRECATED"}${repo ? ` · https://github.com/${repo}` : ""}`);
    if (deprecated) lines.push(`  The maintainers say: "${deprecated}"`);
    if (replacements.length) lines.push(`  Use now: ${replacements.join(", ")}`);
    else if (!deprecated) lines.push("  No hand-picked replacement yet. Read the repo's README, then look for one with recent releases.");
  }
  if (dead.length) lines.push("", "Dead packages still run, but get no fixes. Read the repo's README before a swap, change one package at a time, and test after each.");
  for (const why of new Set(unread.map((miss) => miss.why))) {
    const names = unread.filter((miss) => miss.why === why).map((miss) => miss.name);
    lines.push("", `Not checked (${why}): ${names.join(", ")}`);
  }
  if (!signedIn && unread.some((miss) => miss.why.startsWith("api.github.com is limiting"))) lines.push("GitHub allows 60 reads an hour without a login. Run `gh auth login` for more.");
  return lines.join("\n");
}
