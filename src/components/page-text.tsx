import { useRouterState } from "@tanstack/react-router";
import { textOf } from "@/lib/page-texts";
import { PAGE_TEXT } from "../../server/previews";

// A page's words before its screen is ready: what crawlers and visitors without JavaScript read. They
// are in the page the build drew (or the Worker's own, for /wrapped/<login>), so the browser reads them
// back from there instead of loading them twice.

const inPage = import.meta.env.SSR ? "" : (document.querySelector(`[${PAGE_TEXT}]`)?.innerHTML ?? "");

export function PageText() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const firstPage = useRouterState({ select: (state) => state.resolvedLocation === undefined });
  // Moving between pages keeps the page you are on until the next one is ready.
  if (!import.meta.env.SSR && !firstPage) return null;
  return <div className="page-text" {...{ [PAGE_TEXT]: "" }} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: import.meta.env.SSR ? textOf(pathname) : inPage }} />;
}
