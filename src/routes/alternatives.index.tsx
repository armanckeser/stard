import { createFileRoute } from "@tanstack/react-router";
import { AlternativesPage } from "@/components/alternatives-page";
import { PageFailed } from "@/components/page-failed";
import { contentAt, contentHead } from "@/content/page";

export const Route = createFileRoute("/alternatives/")({
  ssr: true,
  loader: () => contentAt("/alternatives/"),
  errorComponent: PageFailed,
  head: contentHead,
  component: () => <AlternativesPage address="/alternatives/" />,
});
