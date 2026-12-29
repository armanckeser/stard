import { createFileRoute, redirect } from "@tanstack/react-router";
import { AllStarsPage } from "@/components/all-stars-page";
import { starsSearch } from "@/components/repo-table/search";
import { DEMO } from "@/lib/demo";
import { pageHead } from "@/lib/page-heads";

// The demo's bare address opens on the hub (/hub), which leads to every tool. Only when a
// visit starts there: the stars table stays one tap away, and a card's ?user= link,
// /organize or any other page a visit starts on leads to the stars.
// The build draws this page too, where there is no address bar.
const startedOnHome = DEMO && typeof window !== "undefined" && window.location.pathname === import.meta.env.BASE_URL && window.location.search === "";
let landed = false;

export const Route = createFileRoute("/")({
  head: () => pageHead("/"),
  component: AllStarsPage,
  validateSearch: starsSearch,
  beforeLoad: () => {
    const first = !landed;
    landed = true;
    if (startedOnHome && first) throw redirect({ to: "/hub" });
  },
});
