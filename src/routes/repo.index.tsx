import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/content-page";
import { PageFailed } from "@/components/page-failed";
import { contentAt, contentHead } from "@/content/page";

// The most-starred repos on GitHub.
export const Route = createFileRoute("/repo/")({
  ssr: true,
  loader: () => contentAt("/repo"),
  errorComponent: PageFailed,
  head: contentHead,
  component: () => <ContentPage address="/repo" className="repo" />,
});
