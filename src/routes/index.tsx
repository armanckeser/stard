import { createFileRoute, redirect } from "@tanstack/react-router";
import { AllStarsPage } from "@/components/all-stars-page";
import { starsSearch } from "@/components/repo-table/search";
import { DEMO } from "@/lib/demo";
import { drawnScreen } from "@/lib/drawn";
import { pageHead } from "@/lib/page-heads";

// The public site's bare address is Home: the build draws it as /hub, and a visit that starts there is
// moved to /hub before the app starts (src/client.tsx). With anything after the "?", as on a card's
// ?user= link, it is the stars table, as it is for a link inside the app.
export const Route = createFileRoute("/")({
  ssr: true,
  head: () => pageHead("/"),
  component: drawnScreen(AllStarsPage),
  validateSearch: starsSearch,
  beforeLoad: () => {
    if (DEMO && import.meta.env.SSR) throw redirect({ to: "/hub" });
  },
});
