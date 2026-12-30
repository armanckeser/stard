import { useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { OverLimit } from "@/lib/worker-reply";

/** A page that couldn't be read: the network dropped, the site didn't answer, or its requests for the day are used up. */
export function PageFailed({ error }: { error: unknown }) {
  const router = useRouter();
  return (
    <div role="alert" className="flex min-h-[70dvh] flex-col justify-center gap-4">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">{error instanceof OverLimit ? error.title : "This page didn't load"}</h1>
      {error instanceof OverLimit && <p className="text-lg">{error.back}</p>}
      <Button className="self-start" onClick={() => void router.invalidate()}>Try again</Button>
    </div>
  );
}
