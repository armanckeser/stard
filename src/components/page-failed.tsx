import { useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

/** A page that couldn't be read: the network dropped, or the site didn't answer. */
export function PageFailed() {
  const router = useRouter();
  return (
    <div role="alert" className="flex min-h-[70dvh] flex-col justify-center gap-4">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">This page didn't load</h1>
      <Button className="self-start" onClick={() => void router.invalidate()}>Try again</Button>
    </div>
  );
}
