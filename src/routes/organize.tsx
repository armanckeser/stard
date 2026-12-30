import { createFileRoute } from "@tanstack/react-router";
import { AllStarsPage } from "@/components/all-stars-page";
import { starsSearch } from "@/components/repo-table/search";
import { drawnScreen } from "@/lib/drawn";
import { pageHead } from "@/lib/page-heads";

// The stars organizer at an address of its own, for people who search for one: "/" opens on Play.
export const Route = createFileRoute("/organize")({
  ssr: true,
  head: () => pageHead("/organize"),
  component: drawnScreen(AllStarsPage),
  validateSearch: starsSearch,
});
