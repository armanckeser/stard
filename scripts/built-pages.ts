import { SITE_ORIGIN } from "../server/site";

// The public site's pages drawn at build time, so each address answers with a file and a 200. A screen
// with a parameter (list.$listId) can't be listed ahead of time and gets the page for any other address.

/** The addresses of a section of articles (content/guides, content/blog): its index and one for each file. */
export const articlesIn = (section: string, files: string[]): string[] => [`/${section}/`, ...files.filter((file) => file.endsWith(".md")).map((file) => `/${section}/${file.replace(/\.md$/, "")}/`)];

/** The addresses of route files: compose.tsx is /compose; the layout, screens with a parameter and
 * the pages people read (guides.index.tsx), whose addresses come from their files, have none. */
export function screensIn(routeFiles: string[]): string[] {
  return routeFiles
    .filter((file) => /^[a-z]\w*\.tsx$/.test(file))
    .map((file) => file.replace(/\.tsx$/, ""))
    .map((name) => (name === "index" ? "/" : `/${name}`));
}

/** A sitemap of pages of the public site. */
export const sitemapOf = (paths: string[]): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((path) => `  <url><loc>${SITE_ORIGIN}${path}</loc></url>`).join("\n")}\n</urlset>\n`;
