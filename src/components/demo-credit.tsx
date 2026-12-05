import { Info } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// The demo's line at the foot of the sidebar: privacy, a Demo note and the author credit. Rendered only in a demo
// build (see routes/__root.tsx), so a self-hosted instance never shows this line. This file is the one place the app names the
// author's site, which is why the publish gate's personal-domain rule is allowed for this file and nowhere else.
const linkClass = "underline-offset-4 hover:text-foreground hover:underline";

export function DemoCredit() {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 pb-2 text-xs text-muted-foreground">
      <a href="https://armanckeser.com/privacy#demos" target="_blank" rel="noopener" className={linkClass}>
        Privacy
      </a>
      <span aria-hidden>·</span>
      <Popover>
        <PopoverTrigger
          className="-m-1 inline-flex items-center gap-1 rounded p-1 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Info className="size-3.5" /> Demo
        </PopoverTrigger>
        <PopoverContent side="top" align="start" className="w-[min(16rem,calc(100vw-1.5rem))] text-sm leading-relaxed text-muted-foreground">
          This is a demo. Changes stay in this tab.{" "}
          <a href="https://github.com/armanckeser/stard" className="font-medium text-primary underline-offset-4 hover:underline">
            Self-host to sync
          </a>
          .
        </PopoverContent>
      </Popover>
      <span aria-hidden>·</span>
      <a href="https://armanckeser.com" target="_blank" rel="noopener" className={linkClass}>
        by Armanc Keser
      </a>
    </div>
  );
}
