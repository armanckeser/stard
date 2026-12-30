// The public site's pages drawn at build time, so each address answers with a file and a 200. A screen
// with a parameter (list.$listId) can't be listed ahead of time and gets the page for any other address.

/** The addresses of route files: compose.tsx is /compose; the layout and screens with a parameter have none. */
export function screensIn(routeFiles: string[]): string[] {
  return routeFiles
    .filter((file) => file.endsWith(".tsx") && !file.startsWith("__") && !file.includes("$"))
    .map((file) => file.replace(/\.tsx$/, ""))
    .map((name) => (name === "index" ? "/" : `/${name}`));
}
