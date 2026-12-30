// The public site as it is live: its pages built to files and served as GitHub Pages does (/dead is
// dead.html, an address with no file gets 404.html), with the Worker answering /repo and /list in front of them.
// Its repos are Greendale's: some built ahead of time, and one the Worker fills in.
//
//   node e2e/public-site.ts <folder> <port>
import { spawnSync } from "node:child_process";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { LIST_PAGE_PATH, listPage } from "../worker/src/list-page.ts";
import { repoPages } from "../worker/src/repo-page.ts";
import { NOW, REPOS, UNBUILT } from "./greendale-repos.ts";

const [folder, port] = process.argv.slice(2);
const file = join(tmpdir(), `stard-repo-pages-${port}.json`);
writeFileSync(file, JSON.stringify(REPOS));
const build = spawnSync("npx", ["vite", "build", "--logLevel", "error"], { stdio: "inherit", env: { ...process.env, VITE_DEMO: "1", VITE_API_URL: "", OUT_DIR: folder, REPO_PAGES: file } });
if (build.status !== 0) process.exit(build.status ?? 1);

const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".xml": "application/xml", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const isFile = (path: string) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

function fileAt(pathname: string): Response {
  // A leading slash keeps ".." inside the folder.
  const path = normalize(`/${decodeURIComponent(pathname)}`);
  const found = [path, `${path}.html`, join(path, "index.html")].map((name) => join(folder, name)).find(isFile);
  const answer = found ?? join(folder, "404.html");
  return new Response(readFileSync(answer), { status: found ? 200 : 404, headers: { "Content-Type": TYPES[extname(answer)] ?? "application/octet-stream" } });
}

const site = async (address: Request | URL) => fileAt(new URL(address instanceof Request ? address.url : address).pathname);

const kept = new Map<string, Response>();
const cache = {
  match: async (request: RequestInfo | URL) => kept.get(new Request(request).url)?.clone(),
  put: async (request: RequestInfo | URL, response: Response) => void kept.set(new Request(request).url, response.clone()),
};
const known = [...REPOS.repos, UNBUILT];
const named = (names: string[]) => known.filter(({ node }) => names.some((name) => name.toLowerCase() === node.nameWithOwner.toLowerCase()));

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${port}`);
  const list = LIST_PAGE_PATH.exec(url.pathname);
  const reply =
    (await repoPages(url, {
      cache, now: NOW, waitUntil: () => {}, token: "", site,
      facts: { read: async (names) => named(names).map(({ node }) => ({ node, readAt: NOW })), keep: async () => {} },
      health: { read: async (names) => named(names).map(({ node, health }) => ({ name: node.nameWithOwner.toLowerCase(), health, readAt: NOW })), keep: async () => {} },
    })) ??
    (list && (await listPage(list[1], url.origin, site))) ??
    fileAt(url.pathname);
  response.writeHead(reply.status, Object.fromEntries(reply.headers));
  response.end(Buffer.from(await reply.arrayBuffer()));
}).listen(Number(port));
