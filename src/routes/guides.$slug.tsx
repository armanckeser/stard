import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/content-page";
import { PageFailed } from "@/components/page-failed";
import { contentAt, contentHead } from "@/content/page";

export const Route = createFileRoute("/guides/$slug")({
  ssr: true,
  loader: ({ params }) => contentAt(`/guides/${params.slug}/`),
  errorComponent: PageFailed,
  head: contentHead,
  component: Guide,
});

function Guide() {
  return <ContentPage address={Route.useLoaderData().address} />;
}
