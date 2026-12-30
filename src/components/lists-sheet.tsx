import SidebarLists from "@/components/sidebar-lists";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

/** Your Lists on a phone, over the page they were opened from. */
export default function ListsSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto overscroll-contain rounded-t-2xl p-4 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
        <SheetTitle className="sr-only">Your Lists</SheetTitle>
        <SidebarLists />
      </SheetContent>
    </Sheet>
  );
}
