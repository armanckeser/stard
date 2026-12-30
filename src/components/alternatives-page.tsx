import { useEffect, useRef } from "react";
import { ContentPage } from "@/components/content-page";
import "@/content/alternatives.css";

/** An alternatives page. Pressing a column's heading sorts its table by the cells' data-v. */
export function AlternativesPage({ address }: { address: string }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const page = root.current!;
    const sort = (event: MouseEvent) => {
      const heading = (event.target as Element).closest<HTMLButtonElement>("table[data-sort] thead button");
      if (heading) sortBy(heading);
    };
    page.addEventListener("click", sort);
    return () => page.removeEventListener("click", sort);
  }, []);
  return <div ref={root} className="contents"><ContentPage key={address} address={address} className="alternatives" /></div>;
}

/** The rank and the name read from the start; every number is most useful from the top. */
const TEXT_COLUMNS = 2;

function sortBy(heading: HTMLButtonElement) {
  const table = heading.closest("table")!;
  const column = Number(heading.dataset.col);
  const before = heading.dataset.dir;
  const rising = before ? before === "desc" : column < TEXT_COLUMNS;
  for (const other of table.querySelectorAll<HTMLButtonElement>("thead button")) {
    delete other.dataset.dir;
    other.closest("th")!.removeAttribute("aria-sort");
  }
  heading.dataset.dir = rising ? "asc" : "desc";
  heading.closest("th")!.setAttribute("aria-sort", rising ? "ascending" : "descending");
  const body = table.tBodies[0];
  const valueOf = (row: HTMLTableRowElement) => (row.children[column] as HTMLElement).dataset.v ?? "";
  const compare = (a: string, b: string) => (a !== "" && b !== "" && Number.isFinite(Number(a)) && Number.isFinite(Number(b)) ? Number(a) - Number(b) : a.localeCompare(b));
  body.append(...[...body.querySelectorAll("tr")].sort((a, b) => compare(valueOf(a), valueOf(b)) * (rising ? 1 : -1)));
}
