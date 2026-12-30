/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import path from "path";
import cliPackage from "./cli/package.json" with { type: "json" };
import { alternativesPages } from "./scripts/alternatives/pages";
import { articlesIn, screensIn, sitemapOf } from "./scripts/built-pages";
import { thirdPartyLicenses } from "./scripts/third-party-licenses";
import { FRAME_LIST, FRAME_NAME, FRAME_OWNER } from "./server/page-head";
import type { RepoPagesData } from "./server/repo-view";

const LOCAL_BUILD = process.env.VITE_LOCAL === "1";
const PUBLIC_SITE = process.env.VITE_DEMO === "1";

const licenses = thirdPartyLicenses({
  alsoBundled: [
    // Through a CSS @import, which Tailwind inlines outside the module graph.
    "@fontsource-variable/space-grotesk",
    // Inlined in the browser persistence package's prebuilt OPFS worker, which only local builds ship.
    ...(LOCAL_BUILD ? ["@journeyapps/wa-sqlite"] : []),
  ],
});

const listed = alternativesPages();

// The repos built ahead of time, as scripts/repo-pages-data.ts read them. Without that file the build
// draws none, and the Worker fills in every repo's page.
const REPO_PAGES = process.env.REPO_PAGES ?? "content/repos.json";
const built: RepoPagesData = PUBLIC_SITE && existsSync(REPO_PAGES) ? (JSON.parse(readFileSync(REPO_PAGES, "utf8")) as RepoPagesData) : { builtAt: 0, top: [], repos: [] };
const repoAddresses = built.repos.map(({ node }) => `/repo/${node.nameWithOwner}`);
const repoPages: Plugin = {
  name: "repo-pages",
  resolveId: (id) => (id === "virtual:repo-pages" ? "\0repo-pages" : undefined),
  load: (id) => (id === "\0repo-pages" ? { code: `export default JSON.parse(${JSON.stringify(JSON.stringify(built))})`, moduleType: "js" } : undefined),
};
// Pages drawn once for every repo and every List. Their files have names neither can have, and the Worker
// puts the real names in place of the ones they are drawn for.
const frames = [
  { path: `/repo/${FRAME_OWNER}/${FRAME_NAME}`, prerender: { outputPath: "/repo/_frame/" } },
  { path: `/list/${FRAME_LIST}`, prerender: { outputPath: "/list/_frame/" } },
];

const drawnPages = () => [...screensIn(readdirSync("src/routes")), ...["guides", "blog"].flatMap((section) => articlesIn(section, readdirSync(`content/${section}`))), ...listed.pages.map((page) => page.path), "/repo", ...repoAddresses];

// What only the public site serves: the pictures and data of its guides, posts and alternatives, and their sitemaps.
const SITE_FILES = ["_headers", "guides", "blog", "alternatives", "sitemap.xml", "sitemap-pages.xml"];
const siteFiles: Plugin = {
  name: "site-files",
  apply: "build",
  applyToEnvironment: (environment) => environment.name === "client",
  generateBundle() {
    if (!PUBLIC_SITE) return;
    this.emitFile({ type: "asset", fileName: "sitemap-alternatives.xml", source: sitemapOf(listed.sitemap) });
    this.emitFile({ type: "asset", fileName: "sitemap-top.xml", source: sitemapOf(listed.top) });
    this.emitFile({ type: "asset", fileName: "sitemap-repos.xml", source: sitemapOf(repoAddresses) });
    this.emitFile({ type: "asset", fileName: "repo/top.json", source: JSON.stringify(built.top) });
  },
  writeBundle({ dir }) {
    if (!PUBLIC_SITE && dir) for (const name of SITE_FILES) rmSync(path.join(dir, name), { recursive: true, force: true });
  },
};

export default defineConfig({
  // "/" everywhere except the GitHub Pages demo, which sets VITE_BASE=/<repo>/.
  base: process.env.VITE_BASE ?? "/",
  plugins: [
    // Draws the pages to files at build time (docs/ONE-APP.md): the public site has one per address, and
    // the page any other address gets. Your own copy has only that page, which its server answers with.
    tanstackStart({
      pages: PUBLIC_SITE ? [...drawnPages().map((path) => ({ path })), ...frames] : [],
      // The page for an address with no file of its own: a List's (/list/<id>), and any wrong one.
      spa: { enabled: true, maskPath: "/no-such-page", prerender: { outputPath: PUBLIC_SITE ? "/404" : "/index" } },
      // Which pages carry their styles is in src/server.ts.
      server: { build: { inlineCss: true } },
      prerender: { autoStaticPathsDiscovery: false, autoSubfolderIndex: false, crawlLinks: false },
    }),
    react(),
    tailwindcss(),
    licenses,
    siteFiles,
    repoPages,
  ],
  environments: {
    client: { build: { outDir: process.env.OUT_DIR ?? "dist", emptyOutDir: true } },
    // Only the build runs this, to draw the pages.
    ssr: { build: { outDir: "dist-ssr", emptyOutDir: true } },
  },
  // The build draws the pages through a preview server. By name, a container can listen on ::1 and call 127.0.0.1.
  preview: { host: "127.0.0.1" },
  // The demo's /api/lists is a Cloudflare Worker in production; in dev it is
  // `npm run dev` in worker/, on wrangler's default port.
  server: PUBLIC_SITE ? { proxy: { "/api": process.env.DEMO_WORKER ?? "http://localhost:8787" } } : undefined,
  // The version the npx package publishes, shown in the app's footer.
  define: { __APP_VERSION__: JSON.stringify(cliPackage.version) },
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(__dirname, "./src") },
      ...(LOCAL_BUILD || PUBLIC_SITE ? [{
        find: /^@tanstack\/electric-db-collection$/,
        replacement: path.resolve(__dirname, "./src/lib/no-electric.ts"),
      }] : []),
      ...(LOCAL_BUILD ? [] : [{
        find: /^@tanstack\/browser-db-sqlite-persistence$/,
        replacement: path.resolve(__dirname, "./src/lib/no-browser-persistence.ts"),
      }]),
    ],
  },
  // Worktrees hold whole copies of the repo; their tests are their branches', not this one's.
  test: { exclude: ["**/node_modules/**", "**/dist/**", ".worktrees/**"] },
});
