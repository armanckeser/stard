import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/content-page";
import { contentAt } from "@/content/page";

export const Route = createFileRoute("/guides/$slug")({
  ssr: true,
  loader: ({ params }) => contentAt(`/guides/${params.slug}/`),
  head: ({ loaderData }) => loaderData?.tags ?? {},
  component: Guide,
});

function Guide() {
  return <ContentPage address={Route.useLoaderData().address} />;
}
