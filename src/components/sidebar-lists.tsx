import { Link } from "@tanstack/react-router";
import { useLiveQuery } from "@tanstack/react-db";
import { useState } from "react";
import { ListTree, Plus } from "lucide-react";
import { MarkGithubIcon } from "@primer/octicons-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiStarSelf } from "@/lib/api";
import { listCollection, listItemCollection, repoCollection, type StarList } from "@/lib/collections";
import { DEMO, demoSnapshotUser } from "@/lib/demo";
import { localApi } from "@/lib/local-api";
import { APP_MODE } from "@/lib/mode";
import { useShownUser } from "@/lib/visitor";

/** The sidebar's parts that read the stars tables, loaded after the page (routes/__root.tsx). */
export default function SidebarLists() {
  return (
    <>
      <Lists />
      {DEMO ? <a href={`https://github.com/${SELF}`} target="_blank" rel="noopener" className={STAR_CLASS}>{STAR_LABEL}</a> : <StarThisRepo />}
    </>
  );
}

function Lists() {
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
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-lg p-3">
      <div className="flex items-center justify-between mb-3">
        <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <ListTree className="w-4 h-4" /> Lists
        </span>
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
            className="flex items-center gap-3 px-2 py-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors [&.active]:text-foreground [&.active]:bg-accent">
            <span className="text-xs tabular-nums text-muted-foreground w-5 text-right">{countForList(list.id)}</span>
            <span className="truncate">{list.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

const SELF = "armanckeser/stard";
const STAR_CLASS = "mx-3 flex items-center gap-2 rounded-md px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-60";
const STAR_LABEL = <><MarkGithubIcon size={14} /> Star Stard</>;

// Stars the repo with the app's own token. Hidden once the repo is among your stars. The demo
// has no token and shows other people's stars, so there the button is a link that always stays.
function StarThisRepo() {
  const { data: starred } = useLiveQuery((q) =>
    q.from({ repoCollection }).select(({ repoCollection }) => ({ full_name: repoCollection.full_name })),
  );
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  if (state === "done" || (starred ?? []).some((r) => r.full_name.toLowerCase() === SELF)) return null;
  async function star() {
    setState("busy");
    try {
      if (APP_MODE === "local") await localApi.starSelf();
      else await apiStarSelf();
      toast.success("Starred. Thank you!");
      setState("done");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't star the repo.");
      setState("idle");
    }
  }
  return <button type="button" onClick={star} disabled={state === "busy"} className={STAR_CLASS}>{STAR_LABEL}</button>;
}
