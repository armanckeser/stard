import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@/components/ui/button";

export function NoSuchPage() {
  return (
    <div className="flex min-h-[70dvh] flex-col justify-center gap-4">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">No page at this address</h1>
      <Link to="/hub" className={buttonVariants({ className: "self-start" })}>Home</Link>
    </div>
  );
}
