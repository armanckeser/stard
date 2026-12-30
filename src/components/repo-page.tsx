import { useLayoutEffect, useRef } from "react";
import { ContentPage } from "@/components/content-page";
import { keepWords } from "@/content/page";
import type { RepoPageData } from "../../server/repo-view";
import { CONTENT } from "../../server/previews";
import { REPO_DATA } from "../../server/page-head";

const readDrawing = () => import("../../server/repo-view");
// A visit that starts on such a page needs the code at once, before React has taken the page over.
if (!import.meta.env.SSR && document.querySelector(`[${REPO_DATA}]`)) void readDrawing();

/** A public repo's page. Where the Worker sent its numbers, their charts and its card are drawn here. */
export function RepoPage({ address }: { address: string }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const numbers = root.current!.querySelector(`[${REPO_DATA}]`);
    if (!numbers) return;
    let left = false;
    void readDrawing().then(({ repoNumbers }) => {
      if (left) return;
      numbers.outerHTML = repoNumbers(JSON.parse(numbers.querySelector("script")!.textContent) as RepoPageData);
      // Coming back finds the page whole, so it is as tall as it was left.
      keepWords(address, root.current!.querySelector(`[${CONTENT}]`)!.innerHTML);
    });
    return () => void (left = true);
  }, [address]);
  return <div ref={root} className="contents"><ContentPage key={address} address={address} className="repo" /></div>;
}
