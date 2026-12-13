import { type ReactNode, useState } from "react";
import { CheckCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";

// Selection actions float over the content in the thumb zone instead of
// pushing the list down, so checking a box never moves what is under your finger.
export function SelectionBar({
  count,
  total,
  onSelectAll,
  onClear,
  children,
}: {
  count: number;
  total: number;
  onSelectAll?: () => void;
  onClear: () => void;
  children: ReactNode;
}) {
  const open = count > 0;
  // The bar keeps its last count and actions while it slides away.
  const [last, setLast] = useState({ count, children });
  if (open && (last.count !== count || last.children !== children)) setLast({ count, children });

  return (
    <div
      className="selection-bar pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] md:left-64"
      data-open={open || undefined}
      inert={!open}
    >
      <div
        role="toolbar"
        aria-label="Selected repos"
        className="pointer-events-auto flex max-w-full items-center gap-0.5 rounded-2xl border border-white/10 bg-popover/85 p-1.5 shadow-2xl shadow-black/60 backdrop-blur-xl backdrop-saturate-150"
      >
        <Button variant="ghost" size="icon-lg" aria-label="Clear selection" onClick={onClear}>
          <X />
        </Button>
        <span className="min-w-7 px-1 text-center font-medium tabular-nums" aria-live="polite">
          {last.count}
        </span>
        {onSelectAll && (
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label={`Select all ${total}`}
            title={`Select all ${total}`}
            onClick={onSelectAll}
          >
            <CheckCheck />
          </Button>
        )}
        <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-border" />
        {last.children}
      </div>
    </div>
  );
}
