/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  // "1" builds the static, server-less demo (see src/lib/demo.ts).
  readonly VITE_DEMO?: string;
  // "1" builds the app the npx CLI serves (see src/lib/mode.ts).
  readonly VITE_LOCAL?: string;
  // "1" builds the app the perf harness measures (e2e/perf/): the board is reachable from the page, as in development.
  readonly VITE_PERF?: string;
}

/** The numbers the public site's repo pages are drawn from; none in any other build. Set by vite.config.ts. */
declare module "virtual:repo-pages" {
  const data: import("../server/repo-view").RepoPagesData;
  export default data;
}

/** cli/package.json's version, set by vite.config.ts. */
declare const __APP_VERSION__: string;
