import "./lib/plain-http";
import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { RouterClient } from "@tanstack/react-router/ssr/client";
import "./lib/session";
import { countRefVisit } from "./lib/events";
import { DEMO } from "./lib/demo";
import { APP_MODE } from "./lib/mode";
import { getRouter } from "./router";

countRefVisit();
// routes/index.tsx says why. Done before React reads the address, so it finds the page it was drawn as.
if (DEMO && window.location.pathname === import.meta.env.BASE_URL && window.location.search === "") window.history.replaceState(null, "", `${import.meta.env.BASE_URL}hub`);
// These builds open on the owner's stars, so the sync starts with the app. The demo's front page
// doesn't show any, so there each screen loads them.
if (APP_MODE !== "demo") void import("./lib/collections");

// The router's own client, not Start's: that one also carries the code for calling server functions, and
// this app has none (docs/ONE-APP.md).
hydrateRoot(document, <StrictMode><RouterClient router={getRouter()} /></StrictMode>);
