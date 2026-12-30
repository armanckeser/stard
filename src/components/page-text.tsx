import { useRouterState } from "@tanstack/react-router";
import { textOf } from "@/lib/page-texts";
import { PAGE_TEXT } from "../../server/previews";

/**
 * A page's words for crawlers and people without JavaScript, where the screen itself doesn't say them.
 * The Worker puts a person's own here for /wrapped/<login>. Browsers that run scripts never show or read it.
 */
export function PageText() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const words = import.meta.env.SSR ? textOf(pathname) : "";
  return <noscript suppressHydrationWarning {...{ [PAGE_TEXT]: "" }}>{words && <div dangerouslySetInnerHTML={{ __html: words }} />}</noscript>;
}
