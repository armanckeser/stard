import { Link } from "@tanstack/react-router";
import { useLiveQuery } from "@tanstack/react-db";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listCollection, listItemCollection, type StarList } from "@/lib/collections";
import { DEMO, demoSnapshotUser } from "@/lib/demo";
import { useShownUser } from "@/lib/visitor";
import { PANEL_LINK } from "@/components/panel-link";

/** Your Lists, in the Stars panel. They read the stars tables, so they load after the page (components/navigation.tsx). */
export default function Lists() {
  const { data: lists } = useLiveQuery((q) =>
    q.from({ listCollection }).select(({ listCollection }) => listCollection),
  );
  const { data: allListItems } = useLiveQuery((q) =>
    q.from({ listItemCollection }).select(({ listItemCollection }) => listItemCollection),
  );

  // Until a visitor's stars are loaded, the demo's Lists are its owner's.
  const shown = useShownUser();
  const example = DEMO && shown !== null && shown === demoSnapshotUser;

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  function handleCreate() {
    if (!newName.trim()) return;
    listCollection.insert({ id: crypto.randomUUID(), name: newName.trim(), is_private: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as StarList);
    setNewName("");
    setCreating(false);
  }

  function countForList(listId: string) {
    return (allListItems ?? []).filter((li) => li.list_id === listId).length;
  }

  return (
    <section aria-label="Lists">
      <div className="mb-1 flex items-center justify-between pl-3">
        <h3 className="text-xs font-semibold text-muted-foreground">Lists</h3>
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="New list" title="New list" onClick={() => setCreating(true)}>
          <Plus className="w-4 h-4" />
        </Button>
      </div>
      {example && <p className="mb-2 px-2 text-xs text-muted-foreground">An example: @{shown}'s Lists.</p>}
      {creating && (
        <form onSubmit={(e) => { e.preventDefault(); handleCreate(); }} className="mb-2">
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="List name" autoFocus
            onBlur={() => { if (!newName.trim()) setCreating(false); }} className="h-8 text-sm" />
        </form>
      )}
      <div className="space-y-0.5">
        {(lists ?? []).map((list) => (
          <Link key={list.id} to="/list/$listId" params={{ listId: list.id }}
            className={PANEL_LINK}>
            <span className="min-w-0 flex-1 truncate">{list.name}</span>
            <span className="text-xs tabular-nums opacity-70">{countForList(list.id)}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
