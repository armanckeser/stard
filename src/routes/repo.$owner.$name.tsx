import { createFileRoute } from "@tanstack/react-router";
import { PageFailed } from "@/components/page-failed";
import { RepoPage } from "@/components/repo-page";
import { contentAt, contentHead } from "@/content/page";

// Any public repo: its health, star history, a year of activity and its card.
export const Route = createFileRoute("/repo/$owner/$name")({
  ssr: true,
  loader: ({ params }) => contentAt(`/repo/${params.owner}/${params.name}`),
  errorComponent: PageFailed,
  head: contentHead,
  component: Repo,
});

function Repo() {
  return <RepoPage address={Route.useLoaderData().address} />;
}
