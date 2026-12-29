import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/content-page";
import { contentAt } from "@/content/page";

export const Route = createFileRoute("/blog/")({
  ssr: true,
  loader: () => contentAt("/blog/"),
  head: ({ loaderData }) => loaderData?.tags ?? {},
  component: () => <ContentPage address="/blog/" />,
});
