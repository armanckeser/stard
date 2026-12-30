// The site's alternatives and repo pages as static HTML, built
// next to the app: pages.yml copies dist/ over the app's own build. See site/README.md.
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://stard.armanckeser.com",
  // Styles go inline: the Worker keeps /repo pages for a day, longer than a hashed /_astro/ file
  // lives after the next deploy.
  build: { format: "directory", inlineStylesheets: "always" },
  trailingSlash: "ignore",
  // Port 5198 is taken on some machines; the dev server is only for local previews.
  server: { port: 4321 },
});
