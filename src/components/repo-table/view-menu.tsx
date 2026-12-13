import { useState } from "react";
import { ChevronRight, SlidersHorizontal } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BackTo, Checkbox, Choice, Panel } from "./controls";
import { HEALTH } from "./fields";
import { ColumnPanel } from "./lazy-column-panel";
import { useNoHealthScores, useTable } from "./table-context";
import { describeFilter, isActive, sortWords, type ViewState } from "./view";

const ARCHIVED: { value: ViewState["archived"]; label: string }[] = [
  { value: "hide", label: "Hide" },
  { value: "show", label: "Show" },
  { value: "only", label: "Only archived" },
];
const NO_GROUP = "none";

/** Sort, filter, group and columns in one place, which is the only place on a phone. */
export function ViewMenu({ hidden, setHidden }: { hidden: string[]; setHidden?: (hidden: string[]) => void }) {
  const [column, setColumn] = useState<string | null>(null);
  const { fields, state, change } = useTable();
  const noScores = useNoHealthScores();
  const opened = fields.find((field) => field.id === column);

  return (
    <Panel
      label="View"
      trigger={{ className: cn(buttonVariants({ variant: "outline", size: "sm" }), "h-10 px-3 md:h-8"), children: <><SlidersHorizontal className="size-4" /> View</> }}
      onClosed={() => setColumn(null)}
    >
      {opened ? (
        <div className="space-y-2">
          <BackTo title={opened.label} onBack={() => setColumn(null)} />
          <ColumnPanel field={opened} />
        </div>
      ) : (
        <div className="space-y-4">
          <section className="space-y-2">
            <h3 className="font-medium">Group by</h3>
            <Choice
              label="Group by"
              value={state.group ?? NO_GROUP}
              options={[
                { value: NO_GROUP, label: "None" },
                ...fields.filter((field) => field.group && !(field.id === HEALTH && noScores)).map((field) => ({ value: field.id, label: field.label })),
              ]}
              onChange={(group) => change({ group: group === NO_GROUP ? null : group })}
            />
          </section>
          <section>
            <h3 className="mb-1 font-medium">{setHidden ? "Columns" : "Sort and filter"}</h3>
            {fields.map((field, index) => {
              const filter = state.filters[field.id];
              const summary = filter && isActive(filter) ? describeFilter(field, filter) : state.sort.field === field.id ? sortWords(field, state.sort.direction) : "";
              return (
                <div key={field.id} className="flex min-h-8 items-center gap-2.5 pl-1 pointer-coarse:min-h-11">
                  {setHidden && (
                    <Checkbox
                      aria-label={`Show ${field.label}`}
                      checked={!hidden.includes(field.id)}
                      disabled={index === 0}
                      onCheckedChange={(checked) => setHidden(checked ? hidden.filter((id) => id !== field.id) : [...hidden, field.id])}
                    />
                  )}
                  <button type="button" onClick={() => setColumn(field.id)} className="flex min-w-0 flex-1 items-center gap-2 self-stretch rounded-md px-1 text-left outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50">
                    {field.label}
                    <span className="min-w-0 flex-1 truncate text-right text-xs text-muted-foreground">{summary}</span>
                    <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                  </button>
                </div>
              );
            })}
          </section>
          <section className="space-y-2">
            <h3 className="font-medium">Archived repos</h3>
            <Choice label="Archived repos" value={state.archived} options={ARCHIVED} onChange={(archived) => change({ archived })} />
          </section>
        </div>
      )}
    </Panel>
  );
}
