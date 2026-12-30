import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/content-page";
import { PageFailed } from "@/components/page-failed";
import { contentAt } from "@/content/page";

export const Route = createFileRoute("/guides/$slug")({
  ssr: true,
  loader: ({ params }) => contentAt(`/guides/${params.slug}/`),
  errorComponent: PageFailed,
  head: ({ loaderData }) => loaderData?.tags ?? {},
  component: Guide,
});

function Guide() {
  return <ContentPage address={Route.useLoaderData().address} />;
}
