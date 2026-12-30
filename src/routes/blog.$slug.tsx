import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { ContentPage } from "@/components/content-page";
import { PageFailed } from "@/components/page-failed";
import { contentAt } from "@/content/page";

export const Route = createFileRoute("/blog/$slug")({
  ssr: true,
  loader: ({ params }) => contentAt(`/blog/${params.slug}/`),
  errorComponent: PageFailed,
  head: ({ loaderData }) => loaderData?.tags ?? {},
  component: Story,
});

// Each story's charts are their own module, loaded only on that story.
type Charts = { draw: (data: unknown, open: (repo: string) => void) => void };
const CHARTS = import.meta.glob<Charts>("../blog-charts/posts/*.js");

function Story() {
  const { slug } = Route.useParams();
  const navigate = useNavigate();
  useEffect(() => {
    let live = true;
    const read = CHARTS[`../blog-charts/posts/${slug}.js`];
    if (!read) return;
    void Promise.all([read(), fetch(`/blog/${slug}/data.json`).then((reply) => reply.json() as Promise<unknown>)]).then(([charts, data]) => live && charts.draw(data, (repo) => void navigate({ href: `/repo/${repo}` })));
    return () => {
      live = false;
    };
  }, [slug, navigate]);
  return <ContentPage address={Route.useLoaderData().address} />;
}
