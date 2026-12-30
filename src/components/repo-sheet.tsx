import { lazy, Suspense, useEffect, useState, type ComponentProps } from "react";

const load = () => import("./repo-detail-sheet");
const RepoDetailSheet = lazy(async () => ({ default: (await load()).RepoDetailSheet }));

/** One repo's details, over the page they were opened from. Its code comes once the page is up, so it never holds the rows back. */
export function RepoSheet(props: ComponentProps<typeof RepoDetailSheet>) {
  const [opened, setOpened] = useState(false);
  // Kept after the first time, so the sheet can slide out as well as in.
  if (props.open && !opened) setOpened(true);
  useEffect(() => {
    const wait = window.setTimeout(() => void load(), 1500);
    return () => window.clearTimeout(wait);
  }, []);
  return opened && <Suspense fallback={null}><RepoDetailSheet {...props} /></Suspense>;
}
