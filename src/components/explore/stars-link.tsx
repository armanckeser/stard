import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { StarsSearch } from "@/lib/taste";
import { useShownUser } from "@/lib/visitor";

/** A link to the stars table on some of the stars this page counts. It carries whose they are: without a name the table goes back to the visitor's own. */
export function StarsLink({ search, className = "", children }: { search: StarsSearch; className?: string; children: ReactNode }) {
  const shown = useShownUser();
  return (
    <Link to="/organize" search={{ ...search, ...(shown ? { user: shown } : {}) }} className={`rounded-sm font-medium text-foreground underline decoration-muted-foreground/50 underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring ${className}`}>
      {children}
    </Link>
  );
}
