import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CAN_SCORE_HEALTH, scoreHealth } from "@/lib/score-health";
import { CheckRow, Choice } from "./controls";
import { HEALTH, type Field } from "./fields";
import { PickFilterEditor } from "./pick-filter";
import { RangeFilterEditor } from "./range-filter";
import { useNoHealthScores, useTable } from "./table-context";
import { firstDirection, formatNumber, sortWords } from "./view";

const SCORED_PER_SECOND = 20;

/** Everything one column can do: the same panel opens from its header and from View. */
export default function ColumnPanel({ field }: { field: Field }) {
  const { state, change } = useTable();
  const noScores = useNoHealthScores();
  if (field.id === HEALTH && noScores) return <NoHealthScores />;

  const first = firstDirection(field);
  const directions = [first, first === "desc" ? "asc" : "desc"] as const;

  return (
    <div className="space-y-4">
      <Choice
        label={`Sort by ${field.label.toLowerCase()}`}
        value={state.sort.field === field.id ? state.sort.direction : null}
        options={directions.map((direction) => ({ value: direction, label: sortWords(field, direction) }))}
        onChange={(direction) => change({ sort: { field: field.id, direction } })}
      />
      {field.kind === "number" && <RangeFilterEditor field={field} />}
      {(field.kind === "set" || field.kind === "date") && <PickFilterEditor field={field} />}
      {field.group && (
        <div className="border-t pt-2">
          <CheckRow checked={state.group === field.id} onChange={(checked) => change({ group: checked ? field.id : null })}>
            Group by {field.label.toLowerCase()}
          </CheckRow>
        </div>
      )}
    </div>
  );
}

function NoHealthScores() {
  const { repos } = useTable();
  return (
    <div className="space-y-3">
      <p className="font-medium">No health scores yet</p>
      <p className="text-muted-foreground">
        A score from 0 to 10 combines recent commits, issues, contributors, star growth and releases.{" "}
        {CAN_SCORE_HEALTH
          ? `Scoring takes about ${formatNumber(Math.ceil(repos.length / SCORED_PER_SECOND))} seconds.`
          : "Reading those needs a GitHub token, so these stars have no scores in the demo. Run Stard yourself to score your own."}
      </p>
      {CAN_SCORE_HEALTH && (
        <Button size="sm" className="w-full" onClick={() => scoreHealth("missing").catch((error: Error) => toast.error(`Couldn't score health: ${error.message}`))}>
          Score {formatNumber(repos.length)} repos
        </Button>
      )}
    </div>
  );
}
