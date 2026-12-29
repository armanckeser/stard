import { useEffect, useState } from "react";
import { showUser } from "./show-user";
import { sameLogin, shownUser } from "./visitor";

export type StarsOf = { state: "reading"; status: string } | { state: "ready"; missed: string | null } | { state: "failed"; message: string };

/** Puts one person's public stars in the demo's tables, or leaves whoever is there when no one is asked for. Key the component by `login`. */
export function useStarsOf(login: string | undefined): StarsOf {
  const [stars, setStars] = useState<StarsOf>(() => (!login || sameLogin(login, shownUser()) ? { state: "ready", missed: null } : { state: "reading", status: "" }));
  useEffect(() => {
    if (!login || sameLogin(login, shownUser())) return;
    let live = true;
    const tell = (next: StarsOf) => live && setStars(next);
    showUser(login, (status) => tell({ state: "reading", status })).then(
      ({ missed }) => tell({ state: "ready", missed }),
      (error: unknown) => tell({ state: "failed", message: error instanceof Error ? error.message : "Couldn't read those stars." }),
    );
    return () => {
      live = false;
    };
  }, [login]);
  return stars;
}
