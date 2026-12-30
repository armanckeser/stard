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
