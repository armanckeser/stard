import "./lib/plain-http";
import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { StartClient } from "@tanstack/react-start/client";
import "./lib/session";
import { countRefVisit } from "./lib/events";
import { APP_MODE } from "./lib/mode";

countRefVisit();
// These builds open on the owner's stars, so the sync starts with the app. The demo's front page
// doesn't show any, so there each screen loads them.
if (APP_MODE !== "demo") void import("./lib/collections");

hydrateRoot(document, <StrictMode><StartClient /></StrictMode>);
