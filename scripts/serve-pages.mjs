// Serves a build of the public site as GitHub Pages does: /dead is dead.html, and an address with no
// file gets 404.html. For the browser tests that need the drawn files (e2e/pages.e2e.ts).
//
//   node scripts/serve-pages.mjs <folder> <port>
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const [folder, port] = process.argv.slice(2);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

createServer((request, response) => {
  // A leading slash keeps ".." inside the folder.
  const path = normalize(`/${decodeURIComponent(new URL(request.url, "http://localhost").pathname)}`);
  const found = [path, `${path}.html`, join(path, "index.html")].map((name) => join(folder, name)).find(isFile);
  const file = found ?? join(folder, "404.html");
  response.writeHead(found ? 200 : 404, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(response);
}).listen(Number(port));
