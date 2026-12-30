import { createFileRoute } from "@tanstack/react-router";
import { AlternativesPage } from "@/components/alternatives-page";
import { PageFailed } from "@/components/page-failed";
import { contentAt } from "@/content/page";

// What to use instead of a paid product (/alternatives/<product>/), a dead repo or a restrictive license.
export const Route = createFileRoute("/alternatives/$")({
  ssr: true,
  loader: ({ params }) => contentAt(`/alternatives/${params._splat?.replace(/\/$/, "")}/`),
  errorComponent: PageFailed,
  head: ({ loaderData }) => loaderData?.tags ?? {},
  component: Alternatives,
});

function Alternatives() {
  return <AlternativesPage address={Route.useLoaderData().address} />;
}
