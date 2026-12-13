import { lazy, Suspense } from "react";
import type { Field } from "./fields";

// The slider, calendar and menus a panel holds are as big as the rest of the table, so they load after it is on screen.
export const loadColumnPanel = () => import("./column-panel");
const Loaded = lazy(loadColumnPanel);

export function ColumnPanel({ field }: { field: Field }) {
  return <Suspense fallback={<div className="h-40" />}><Loaded field={field} /></Suspense>;
}
