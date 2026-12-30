// Asks the site for every address a sitemap names, and for one of each kind the Worker answers, and says
// what changed since a saved run. For before and after a change of who serves the site (docs/MOVE-THE-DOMAIN.md).
//
//   node scripts/check-addresses.mjs https://stard.armanckeser.com --save before.json
//   node scripts/check-addresses.mjs https://stard.armanckeser.com --against before.json
//
// It only reads, about 1,100 addresses in a minute. Exits 1 when an address fails or says something else than before.
import { readFileSync, writeFileSync } from "node:fs";

const SITE = "https://stard.armanckeser.com";
const AT_ONCE = 8;
/** Addresses no sitemap names: what the Worker draws or fills in, moved ones, files, and a wrong one. */
const OTHERS = [
  "/", "/hub", "/run", "/run?me=armanckeser", "/battle?a=armanckeser&b=simonw", "/finds?user=armanckeser", "/team", "/wrapped", "/wrapped/armanckeser", "/list/UL_check", "/compose", "/explore",
  "/repo/armanckeser/stard", "/repo/facebook/react", "/repo/armanckeser/no-such-repo", "/guides", "/no-such-page",
  "/robots.txt", "/favicon.svg", "/og.jpg", "/repo/top.json", "/api/run/opponents", "/api/card/wrapped.svg?user=armanckeser",
];

const [origin, mode, file] = process.argv.slice(2);
if (!origin || !["--save", "--against"].includes(mode) || !file) throw new Error("Usage: node scripts/check-addresses.mjs <origin> --save|--against <file>");

const at = (address) => new URL(address.replace(SITE, ""), origin);
const locsIn = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].replaceAll("&amp;", "&"));

async function sitemapped(address) {
  const xml = await (await fetch(at(address))).text();
  const found = locsIn(xml);
  return xml.includes("<sitemapindex") ? (await Promise.all(found.map(sitemapped))).flat() : found;
}

/** The tags a search engine reads. Read as text: a parsed page takes megabytes, and there are a thousand. */
function tagsOf(html) {
  const head = html.slice(0, html.indexOf("</head>"));
  const attribute = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag ?? "")?.[1];
  const tag = (kind, name, value) => [...head.matchAll(new RegExp(`<${kind}\\b[^>]*>`, "g"))].map((match) => match[0]).find((found) => attribute(found, name) === value);
  return {
    title: /<title>([^<]*)/.exec(head)?.[1],
    canonical: attribute(tag("link", "rel", "canonical"), "href"),
    robots: attribute(tag("meta", "name", "robots"), "content"),
    preview: tag("meta", "property", "og:title") !== undefined,
    data: html.includes('type="application/ld+json"'),
    h1: /<h1[^>]*>(.*?)<\/h1>/s.exec(html)?.[1].replace(/<[^>]+>/g, ""),
  };
}

/** What an address answers, as far as a visitor, a search engine or a link preview can tell. Numbers that move daily are left out. */
async function read(address) {
  try {
    const reply = await fetch(at(address), { headers: { "User-Agent": "Mozilla/5.0 (stard address check)" } });
    const type = (reply.headers.get("Content-Type") ?? "").split(";")[0];
    const said = { status: reply.status, at: decodeURI(new URL(reply.url).pathname).replace(/(.)\/$/, "$1"), type };
    if (type !== "text/html") return said;
    return { ...said, ...tagsOf(await reply.text()) };
  } catch (error) {
    return { status: 0, error: String(error.cause ?? error) };
  }
}

const addresses = [...new Set([...(await sitemapped("/sitemap.xml")), ...(await sitemapped("/sitemap-top.xml")), ...OTHERS])].map((address) => address.replace(SITE, ""));
const answers = {};
const queue = [...addresses];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let address = queue.shift(); address; address = queue.shift()) answers[address] = await read(address);
}));

const failed = addresses.filter((address) => answers[address].status === 0 || answers[address].status >= 500);
console.log(`${addresses.length} addresses, ${failed.length} failed${failed.map((address) => `\n  ${address}: ${answers[address].error ?? answers[address].status}`).join("")}`);
if (mode === "--save") writeFileSync(file, JSON.stringify(answers, null, 1));
else {
  const before = JSON.parse(readFileSync(file, "utf8"));
  // A repo can leave the top 1,000 overnight, so an address that is gone from the sitemaps is asked for once more.
  const changed = [];
  for (const [address, then] of Object.entries(before)) {
    const now = answers[address] ?? (await read(address));
    const fields = [...new Set([...Object.keys(then), ...Object.keys(now)])].filter((field) => JSON.stringify(then[field]) !== JSON.stringify(now[field]));
    if (fields.length) changed.push(`  ${address}\n${fields.map((field) => `    ${field}: ${then[field] ?? "(none)"} -> ${now[field] ?? "(none)"}`).join("\n")}`);
  }
  console.log(`${changed.length} say something else than before${changed.map((line) => `\n${line}`).join("")}`);
  if (changed.length) process.exitCode = 1;
}
if (failed.length) process.exitCode = 1;
