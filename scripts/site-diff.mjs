// Compares two builds of the site, page by page, for what search engines and link previews
// read: every URL, <title>, meta description, canonical, robots, Open Graph and Twitter tags,
// JSON-LD and the <h1>, every sitemap's URLs, and every other file (images, datasets).
// A page's sentences are compared too, so text lost in a move shows up. Exits 1 on any loss.
//
//   node scripts/site-diff.mjs <old-dir> <new-dir> [path-prefix ...]
//
// Old is the build before a change (main's public/ or dist/), new is the build after it.
// With prefixes, only files under them are compared (e.g. /guides/ /blog/ /sitemap).
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { Window } from "happy-dom";

function files(root, dir = root) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(root, path) : ["/" + relative(root, path).split(sep).join("/")];
  });
}

/** A JSON value with its keys sorted, so two JSON-LD blocks compare by meaning. */
const canonical = (value) =>
  Array.isArray(value) ? value.map(canonical) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])])) : value;

const BLOCKS = "p, h1, h2, h3, h4, li, div, figure, figcaption, aside, section, header, footer, pre, td, th, tr, ul, ol, dt, dd, a.btn, a.button, footer a, footer span";

/** What a page tells search engines and link previews, as name → value, and its sentences. */
export function headOf(html) {
  const window = new Window();
  const document = window.document;
  document.write(html);
  const fields = {};
  const text = (el) => el?.textContent.replace(/\s+/g, " ").trim();
  fields.title = text(document.querySelector("title"));
  fields.description = document.querySelector('meta[name="description"]')?.getAttribute("content");
  fields.canonical = document.querySelector('link[rel="canonical"]')?.getAttribute("href");
  fields.robots = document.querySelector('meta[name="robots"]')?.getAttribute("content");
  for (const meta of document.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"]')) {
    fields[meta.getAttribute("property") ?? meta.getAttribute("name")] = meta.getAttribute("content");
  }
  const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((script) => JSON.stringify(canonical(JSON.parse(script.textContent))));
  fields.jsonLd = ld.sort().join("\n") || undefined;
  fields.h1 = text(document.querySelector("h1"));
  for (const drop of document.querySelectorAll("script, style, nav, header.bar")) drop.remove();
  // A line break around every block, so text from two paragraphs never runs together.
  for (const block of document.querySelectorAll(BLOCKS)) {
    block.before(document.createTextNode("\n"));
    block.after(document.createTextNode("\n"));
  }
  const lines = (document.body?.textContent ?? "").split(/\n+/);
  const sentences = new Set(lines.flatMap((line) => line.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/)).filter((s) => s.length > 2));
  window.close();
  for (const key of Object.keys(fields)) if (fields[key] === undefined) delete fields[key];
  return { fields, sentences };
}

const locs = (xml) => new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim()));

/** Every loss from `oldDir` to `newDir`, and what was only added, under `prefixes`. */
export function diffSites(oldDir, newDir, prefixes = []) {
  const wanted = (path) => prefixes.length === 0 || prefixes.some((prefix) => path.startsWith(prefix));
  const lost = [];
  const added = [];
  const dropped = [];
  let pages = 0;
  for (const path of files(oldDir).filter(wanted)) {
    // Stylesheets and scripts are how a page looks, not an address anyone links to.
    if (/\.(css|js)$/.test(path)) {
      if (!existsSync(join(newDir, path))) dropped.push(path);
      continue;
    }
    const after = join(newDir, path);
    if (!existsSync(after)) {
      lost.push(`${path}: missing`);
      continue;
    }
    if (path.endsWith(".html")) {
      pages++;
      const before = headOf(readFileSync(join(oldDir, path), "utf8"));
      const now = headOf(readFileSync(after, "utf8"));
      for (const [key, value] of Object.entries(before.fields)) {
        if (now.fields[key] !== value) lost.push(`${path}: ${key}\n    old: ${value}\n    new: ${now.fields[key] ?? "(none)"}`);
      }
      for (const key of Object.keys(now.fields)) if (!(key in before.fields)) added.push(`${path}: ${key} = ${now.fields[key]}`);
      const gone = [...before.sentences].filter((sentence) => !now.sentences.has(sentence));
      if (gone.length) lost.push(`${path}: ${gone.length} sentence(s) gone\n${gone.map((s) => `    - ${s}`).join("\n")}`);
    } else if (path.endsWith(".xml")) {
      const before = locs(readFileSync(join(oldDir, path), "utf8"));
      const now = locs(readFileSync(after, "utf8"));
      const gone = [...before].filter((loc) => !now.has(loc));
      if (gone.length) lost.push(`${path}: ${gone.length} URL(s) gone\n${gone.map((loc) => `    - ${loc}`).join("\n")}`);
    } else if (!readFileSync(join(oldDir, path)).equals(readFileSync(after))) {
      lost.push(`${path}: file changed`);
    }
  }
  return { pages, lost, added, dropped };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [oldDir, newDir, ...prefixes] = process.argv.slice(2);
  if (!oldDir || !newDir) throw new Error("Usage: node scripts/site-diff.mjs <old-dir> <new-dir> [path-prefix ...]");
  const { pages, lost, added, dropped } = diffSites(oldDir, newDir, prefixes);
  if (dropped.length) console.log(`Stylesheets and scripts no longer served: ${dropped.join(", ")}\n`);
  if (added.length) console.log(`Added (not a loss):\n${added.map((line) => `  ${line}`).join("\n")}\n`);
  console.log(lost.length ? `${lost.length} loss(es) across ${pages} pages:\n${lost.map((line) => `  ${line}`).join("\n")}` : `No losses across ${pages} pages.`);
  process.exitCode = lost.length ? 1 : 0;
}
