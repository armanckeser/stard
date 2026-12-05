// The site's content pages (guides, blog, alternatives, repo pages) as static HTML, built
// next to the app: pages.yml copies dist/ over the app's own build. See site/README.md.
import { defineConfig } from "astro/config";
import { satteri } from "@astrojs/markdown-satteri";

export default defineConfig({
  site: "https://stard.armanckeser.com",
  // Styles go inline: the Worker keeps /repo pages for a day, longer than a hashed /_astro/ file
  // lives after the next deploy.
  build: { format: "directory", inlineStylesheets: "always" },
  trailingSlash: "ignore",
  // Straight quotes stay straight: the pages keep the exact text they had, and code samples stay copyable.
  markdown: { processor: satteri({ features: { smartPunctuation: false } }) },
  // Port 5198 is taken on some machines; the dev server is only for local previews.
  server: { port: 4321 },
});
