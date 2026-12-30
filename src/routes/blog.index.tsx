import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/content-page";
import { PageFailed } from "@/components/page-failed";
import { contentAt, contentHead } from "@/content/page";

export const Route = createFileRoute("/blog/")({
  ssr: true,
  loader: () => contentAt("/blog/"),
  errorComponent: PageFailed,
  head: contentHead,
  component: () => <ContentPage address="/blog/" />,
});
