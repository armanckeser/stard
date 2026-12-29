import { createStart } from "@tanstack/react-start";

// The app's screens read the browser's storage, WebGL and the stars tables, so they are drawn in the
// browser. The layout around them, and any route that asks for `ssr: true`, is drawn at build time.
export const startInstance = createStart(() => ({ defaultSsr: false }));
