import { useState } from "react";
import { Command as CommandPrimitive } from "cmdk";
import { Plus, Tag as TagIcon, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Command, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import type { Repo } from "@/lib/collections";
import { addTags, removeTag, tagNames, useTags } from "@/lib/tags";

const SUGGESTIONS = 6;

/** Type a tag and press Enter. What was typed always comes first, so "cli" never turns into "client". */
export function TagInput({ repos, autoFocus, onAdded }: { repos: Repo[]; autoFocus?: boolean; onAdded?: () => void }) {
  const { tags, tagIdsByRepo } = useTags();
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState(false);

  const names = tagNames(typed);
  const query = (names.at(-1) ?? "").toLowerCase();
  const onAll = (tagId: string) => repos.every((repo) => tagIdsByRepo.get(repo.id)?.includes(tagId));
  const suggestions = tags
    .filter((tag) => tag.name.toLowerCase().includes(query) && tag.name.toLowerCase() !== query && !onAll(tag.id))
    .slice(0, SUGGESTIONS);

  function add(text: string) {
    void addTags(text, repos);
    setTyped("");
    onAdded?.();
  }

  return (
    <Command
      shouldFilter={false}
      label="Add a tag"
      className="h-auto overflow-visible bg-transparent p-0"
      onFocus={() => setOpen(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    >
      <CommandPrimitive.Input asChild value={typed} onValueChange={setTyped}>
        <Input placeholder="Add a tag" autoFocus={autoFocus} maxLength={100} autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="done" className="h-10 sm:h-8" />
      </CommandPrimitive.Input>
      {open && (names.length > 0 || suggestions.length > 0) && (
        // Keeps the focus in the box, so a tap on a tag adds it before the list closes.
        <CommandList className="mt-1 rounded-lg border bg-popover p-1" onMouseDown={(event) => event.preventDefault()}>
          {names.length > 0 && (
            <CommandItem value="typed" onSelect={() => add(typed)} className="min-h-10 sm:min-h-8">
              <Plus /><span className="truncate">Add {names.map((name) => `"${name}"`).join(", ")}</span>
            </CommandItem>
          )}
          {suggestions.map((tag) => (
            <CommandItem key={tag.id} value={tag.id} onSelect={() => add([...names.slice(0, -1), tag.name].join(","))} className="min-h-10 sm:min-h-8">
              <TagIcon /><span className="truncate">{tag.name}</span>
            </CommandItem>
          ))}
        </CommandList>
      )}
    </Command>
  );
}

/** One repo's tags, each with a button that takes it off, and the box to add more. */
export function RepoTags({ repo }: { repo: Repo }) {
  const { tags, tagIdsByRepo } = useTags();
  const ids = tagIdsByRepo.get(repo.id) ?? [];
  const own = tags.filter((tag) => ids.includes(tag.id)).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div>
      <span className="mb-1.5 block text-sm text-muted-foreground">Tags</span>
      {own.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {own.map((tag) => (
            <Badge key={tag.id} variant="secondary" className="h-7 max-w-full gap-0 pr-0 pl-2.5">
              <span className="truncate">{tag.name}</span>
              <button type="button" aria-label={`Remove tag ${tag.name}`} onClick={() => removeTag(repo.id, tag.id)} className="flex h-full items-center rounded-full pr-2 pl-1.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
                <X className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
      <TagInput key={repo.id} repos={[repo]} />
    </div>
  );
}
