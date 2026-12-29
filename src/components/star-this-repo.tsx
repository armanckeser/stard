import { useLiveQuery } from "@tanstack/react-db";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { apiStarSelf } from "@/lib/api";
import { repoCollection } from "@/lib/collections";
import { localApi } from "@/lib/local-api";
import { APP_MODE } from "@/lib/mode";

const SELF = "armanckeser/stard";

/** Stars Stard with the app's own token, and hides once Stard is among your stars. Reads the stars tables, so it loads after the page. */
export default function StarThisRepo({ className, children }: { className: string; children: ReactNode }) {
  const { data: starred } = useLiveQuery((q) =>
    q.from({ repoCollection }).select(({ repoCollection }) => ({ full_name: repoCollection.full_name })),
  );
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  if (state === "done" || (starred ?? []).some((r) => r.full_name.toLowerCase() === SELF)) return null;
  async function star() {
    setState("busy");
    try {
      if (APP_MODE === "local") await localApi.starSelf();
      else await apiStarSelf();
      toast.success("Starred. Thank you!");
      setState("done");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't star the repo.");
      setState("idle");
    }
  }
  return <button type="button" onClick={star} disabled={state === "busy"} className={`${className} disabled:opacity-60`}>{children}</button>;
}
