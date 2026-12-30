import { useRouter } from "@tanstack/react-router";
import { useState, type MouseEvent, type SyntheticEvent } from "react";
import { wordsAt } from "@/content/page";
import "@/content/content.css";
import { hasPage, readAhead } from "@/lib/open-address";
import { CONTENT } from "../../server/previews";

type ContentPageProps = { address: string; className?: string };

/** A page people read, as the HTML it was drawn as. Its links to other pages of Stard open inside the app. */
export const ContentPage = (props: ContentPageProps) => <Words key={props.address} {...props} />;

function Words({ address, className = "" }: ContentPageProps) {
  const router = useRouter();
  // One object for as long as the page is open. React writes the words anew for another one, even with the same
  // words in it, and with them go the focus, a table's order and the charts drawn into the page.
  const [words] = useState(() => ({ __html: wordsAt(address) }));
  const pageOf = (event: SyntheticEvent): URL | undefined => {
    const link = (event.target as Element).closest("a");
    if (!link || link.target || link.hasAttribute("download")) return undefined;
    const to = new URL(link.href, window.location.href);
    return to.origin === window.location.origin && hasPage(router, to.pathname) ? to : undefined;
  };
  const open = (event: MouseEvent<HTMLElement>) => {
    const to = pageOf(event);
    if (!to || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // A link to a heading of this page is the browser's own to follow.
    if (to.pathname === window.location.pathname && to.hash) return;
    event.preventDefault();
    void router.navigate({ href: to.pathname + to.search + to.hash });
  };
  // The router's own links do this; these are plain ones, in the page's words.
  const read = (event: SyntheticEvent) => {
    const to = pageOf(event);
    if (to && to.pathname !== window.location.pathname && readAhead(to.pathname)) void router.preloadRoute({ to: to.pathname });
  };
  return <div className={`content ${className}`} onClick={open} onPointerOver={read} onFocus={read} suppressHydrationWarning {...{ [CONTENT]: "" }} dangerouslySetInnerHTML={words} />;
}
