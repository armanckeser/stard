import { createFileRoute, Link } from "@tanstack/react-router";
import { buttonVariants } from "@/components/ui/button";
import { FRONT_TAGS } from "@/lib/page-heads";

// Any address no other page has. The build draws this one as the file such an address gets (vite.config.ts).
export const Route = createFileRoute("/$")({ head: () => ({ meta: FRONT_TAGS }), component: NoSuchPage });

function NoSuchPage() {
  return (
    <div className="flex min-h-[70dvh] flex-col justify-center gap-4">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">No page at this address</h1>
      <Link to="/hub" className={buttonVariants({ className: "self-start" })}>Home</Link>
    </div>
  );
}
