// The static demo build (VITE_DEMO=1): no server, no token. It opens on a
// build-time snapshot of one user's public stars, Lists and health scores
// (scripts/build-demo-data.ts) and can swap in anyone else's public stars,
// read straight from GitHub's REST API in the browser.

import { APP_MODE } from "./mode";

export const DEMO = APP_MODE === "demo";

// Its owner's name comes in a file of its own, so a page that only needs the name doesn't load the
// stars (demo-seed.ts). A glob, so a normal build, which never runs the script, still compiles.
const owners = import.meta.glob<{ user: string }>("./demo/demo-user.json", { eager: true, import: "default" });

export const demoSnapshotUser = DEMO ? (Object.values(owners)[0]?.user ?? null) : null;
