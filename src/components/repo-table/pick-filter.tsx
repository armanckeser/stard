import { useMemo, useState } from "react";
import { CheckIcon, ChevronDown, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import * as CalendarParts from "@ui-sdk/react/calendar";
import * as RadioParts from "@ui-sdk/react/radio";
import * as SelectParts from "@ui-sdk/react/select";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { BackTo, CheckRow, FOCUS, POPUP, TextButton } from "./controls";
import type { DateField, SetField } from "./fields";
import { useTable } from "./table-context";
import { DATE_PRESETS, dayOf, filterRepos, formatDay, formatNumber, isActive, isPick, type Operator, type PickFilter } from "./view";

const OPERATORS: { value: Operator; label: string }[] = [
  { value: "is", label: "Is" },
  { value: "not", label: "Is not" },
  { value: "empty", label: "Is empty" },
  { value: "filled", label: "Is not empty" },
];
const SEARCH_FROM = 10;
/** Topics run to thousands; past this many, the search box finds the rest. */
const SHOWN = 100;

export function PickFilterEditor({ field }: { field: SetField | DateField }) {
  const { state, setFilter } = useTable();
  const saved = state.filters[field.id];
  const [filter, setLocal] = useState<PickFilter>(saved && isPick(saved) ? saved : { op: "is", values: [] });

  function save(next: PickFilter) {
    setLocal(next);
    setFilter(field.id, isActive(next) ? next : null);
  }
  const setValues = (values: string[]) => save({ ...filter, values });

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <SelectParts.Select value={filter.op} onValueChange={(op) => { if (op) save({ ...filter, op }); }}>
          <SelectParts.SelectTrigger aria-label={`${field.label} condition`} className={cn("flex h-8 items-center gap-1 rounded-md border border-input bg-input/30 pr-1.5 pl-2.5 pointer-coarse:h-11", FOCUS)}>
            <SelectParts.SelectValue />
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </SelectParts.SelectTrigger>
          <SelectParts.SelectContent className={cn(POPUP, "min-w-(--anchor-width) p-1 text-sm")}>
            {(field.kind === "date" ? OPERATORS.slice(0, 2) : OPERATORS).map((operator) => (
              <SelectParts.SelectItem key={operator.value} value={operator.value} className="flex cursor-default items-center justify-between gap-4 rounded-md px-2 py-1.5 outline-none data-highlighted:bg-accent pointer-coarse:min-h-11">
                {operator.label}
                <SelectParts.SelectItemIndicator><CheckIcon className="size-3.5 text-primary" /></SelectParts.SelectItemIndicator>
              </SelectParts.SelectItem>
            ))}
          </SelectParts.SelectContent>
        </SelectParts.Select>
        {isActive(filter) && <TextButton onClick={() => save({ op: "is", values: [] })}>Clear</TextButton>}
      </div>
      {(filter.op === "is" || filter.op === "not") && (field.kind === "date"
        ? <DatePicks field={field} values={filter.values} onChange={setValues} />
        : <ValuePicks field={field} values={filter.values} onChange={setValues} />)}
    </div>
  );
}

function ValuePicks({ field, values, onChange }: { field: SetField; values: string[]; onChange: (values: string[]) => void }) {
  const { repos, fields, state } = useTable();
  const [search, setSearch] = useState("");
  const options = useMemo(() => {
    const counts = new Map(values.map((value) => [value, 0]));
    for (const repo of filterRepos(repos, fields, state, field.id)) {
      for (const value of field.pickable?.(repo) ?? field.values(repo)) counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return [...counts].map(([value, count]) => ({ value, name: field.nameOf(value), count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [repos, fields, state, field, values]);

  const name = field.label.toLowerCase();
  const found = options.filter((option) => option.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <>
      {options.length > SEARCH_FROM && (
        <Input type="search" aria-label={`Find a ${name}`} placeholder={`Find a ${name}`} value={search} onChange={(event) => setSearch(event.target.value)} className="h-8 pointer-coarse:h-11" />
      )}
      <div className="max-h-60 overflow-y-auto overscroll-contain">
        {found.slice(0, SHOWN).map((option) => (
          <CheckRow
            key={option.value}
            checked={values.includes(option.value)}
            onChange={(checked) => onChange(checked ? [...values, option.value] : values.filter((value) => value !== option.value))}
          >
            <span className="min-w-0 flex-1 truncate" title={option.name}>{option.name}</span>
            <span className="text-xs tabular-nums text-muted-foreground">{option.count}</span>
          </CheckRow>
        ))}
        {found.length === 0 && <p className="px-1 py-2 text-muted-foreground">No {name} by that name.</p>}
        {found.length > SHOWN && <p className="px-1 py-2 text-xs text-muted-foreground">{formatNumber(found.length - SHOWN)} more. Search to find them.</p>}
      </div>
    </>
  );
}

const SIDES = [
  { id: "on", label: "On" },
  { id: "before", label: "Before" },
  { id: "after", label: "After" },
];

function DatePicks({ field, values, onChange }: { field: DateField; values: string[]; onChange: (values: string[]) => void }) {
  const { repos, fields, state } = useTable();
  const [picking, setPicking] = useState<string | null>(null);
  const counts = useMemo(
    () => DATE_PRESETS.map(({ id }) => filterRepos(repos, fields, { ...state, filters: { ...state.filters, [field.id]: { op: "is", values: [id] } } }).length),
    [repos, fields, state, field],
  );
  const dayFor = (side: string) => values.find((value) => value.startsWith(`${side}:`))?.slice(side.length + 1);

  if (picking) {
    const label = SIDES.find((side) => side.id === picking)!.label;
    return (
      <div className="space-y-2">
        <BackTo onBack={() => setPicking(null)} title={label} />
        <DayPicker
          value={dayFor(picking)}
          onPick={(day) => {
            // Before and After work together as a span; On and the presets stand alone.
            const partner = { before: "after:", after: "before:" }[picking];
            onChange([...values.filter((value) => partner && value.startsWith(partner)), `${picking}:${day}`]);
            setPicking(null);
          }}
        />
      </div>
    );
  }

  return (
    <div>
      <RadioParts.RadioGroup aria-label={field.label} value={values.length === 1 ? values[0] : null} onValueChange={(preset) => { if (preset) onChange([preset]); }}>
        {DATE_PRESETS.map((preset, index) => (
          <label key={preset.id} className="flex min-h-8 cursor-pointer items-center gap-2.5 rounded-md px-1 hover:bg-muted/50 pointer-coarse:min-h-11">
            <RadioParts.Radio value={preset.id} className="flex size-4 shrink-0 items-center justify-center rounded-full border border-input bg-input/30 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:border-primary">
              <RadioParts.RadioIndicator className="size-2 rounded-full bg-primary" />
            </RadioParts.Radio>
            <span className="flex-1">{preset.label}</span>
            <span className="text-xs tabular-nums text-muted-foreground">{counts[index]}</span>
          </label>
        ))}
      </RadioParts.RadioGroup>
      <div className="mt-2 border-t pt-2">
        {SIDES.map((side) => {
          const day = dayFor(side.id);
          return (
            <button key={side.id} type="button" onClick={() => setPicking(side.id)} className="flex min-h-8 w-full items-center justify-between rounded-md px-1 text-left outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-11">
              {day ? <span>{side.label} <span className="font-medium text-primary">{formatDay(day)}</span></span> : `${side.label}…`}
              {!day && <Plus className="size-3.5 text-muted-foreground" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const STEP = "flex size-8 items-center justify-center rounded-md outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:opacity-30";

function DayPicker({ value, onPick }: { value?: string; onPick: (day: string) => void }) {
  return (
    <CalendarParts.Calendar defaultValue={value} max={dayOf(Date.now())} weekdayFormat="narrow" onValueChange={(day) => { if (typeof day === "string") onPick(day); }}>
      <div className="mb-1 flex items-center justify-between">
        <CalendarParts.CalendarPrevious className={STEP}><ChevronLeft className="size-4" /></CalendarParts.CalendarPrevious>
        <CalendarParts.CalendarHeading className="font-medium" />
        <CalendarParts.CalendarNext className={STEP}><ChevronRight className="size-4" /></CalendarParts.CalendarNext>
      </div>
      <CalendarParts.CalendarGrid className="w-full table-fixed text-center [&_tr]:border-0!">
        <CalendarParts.CalendarWeekdays>
          {(index) => <CalendarParts.CalendarWeekday index={index} className="h-8 text-xs font-normal text-muted-foreground" />}
        </CalendarParts.CalendarWeekdays>
        <CalendarParts.CalendarWeeks>
          {(cell) => (
            <CalendarParts.CalendarDay
              value={cell.date}
              className="h-8 cursor-pointer rounded-md tabular-nums outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-30 data-outside:text-muted-foreground data-selected:bg-primary data-selected:text-primary-foreground data-today:font-bold pointer-coarse:h-11"
            />
          )}
        </CalendarParts.CalendarWeeks>
      </CalendarParts.CalendarGrid>
    </CalendarParts.Calendar>
  );
}
