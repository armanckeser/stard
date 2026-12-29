import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/content-page";
import { contentAt } from "@/content/page";

export const Route = createFileRoute("/guides/")({
  ssr: true,
  loader: () => contentAt("/guides/"),
  head: ({ loaderData }) => loaderData?.tags ?? {},
  component: () => <ContentPage address="/guides/" />,
});
