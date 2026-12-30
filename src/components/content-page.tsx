import { useRouter } from "@tanstack/react-router";
import type { MouseEvent } from "react";
import { wordsAt } from "@/content/page";
import "@/content/content.css";
import { hasPage } from "@/lib/open-address";
import { CONTENT } from "../../server/previews";

/** A page people read, as the HTML it was drawn as. Its links to other pages of Stard open inside the app. */
export function ContentPage({ address, className = "" }: { address: string; className?: string }) {
  const router = useRouter();
  const open = (event: MouseEvent<HTMLElement>) => {
    const link = (event.target as Element).closest("a");
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const to = new URL(link.href, window.location.href);
    if (link.target || link.hasAttribute("download") || to.origin !== window.location.origin || !hasPage(router, to.pathname)) return;
    // A link to a heading of this page is the browser's own to follow.
    if (to.pathname === window.location.pathname && to.hash) return;
    event.preventDefault();
    void router.navigate({ href: to.pathname + to.search + to.hash });
  };
  return <div className={`content ${className}`} onClick={open} suppressHydrationWarning {...{ [CONTENT]: "" }} dangerouslySetInnerHTML={{ __html: wordsAt(address) }} />;
}
