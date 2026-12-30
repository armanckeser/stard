import { createFileRoute } from "@tanstack/react-router";
import { NoSuchPage } from "@/components/no-such-page";
import { FRONT_TAGS } from "@/lib/page-heads";

// Any address no other page has. The build draws this one as the file such an address gets (vite.config.ts).
export const Route = createFileRoute("/$")({ head: () => ({ meta: FRONT_TAGS }), component: NoSuchPage });
