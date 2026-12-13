import { type ReactNode, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight, Filter as FilterIcon, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useIsDesktop } from "@/hooks/use-media-query";
import type { Repo } from "@/lib/collections";
import { useScoringHealth } from "@/lib/score-health";
import { cn } from "@/lib/utils";
import { RepoCell } from "./columns";
import { Checkbox, FOCUS, Panel, TextButton } from "./controls";
import { HEALTH, type Field } from "./fields";
import { ColumnPanel, loadColumnPanel } from "./lazy-column-panel";
import { RepoMobileRow } from "./mobile-row";
import { SelectionBar } from "./selection-bar";
import { TableContext, useNoHealthScores, useTable } from "./table-context";
import { useHeldHealth } from "./use-held-health";
import { describeFilter, filterRepos, firstDirection, formatNumber, groupRepos, isActive, sortRepos, sortWords, type RepoGroup, type ViewState } from "./view";
import { ViewMenu } from "./view-menu";

const PAGE_SIZE = 20;
const GROUP_PREVIEW = 5;
/** A view this short shows its groups whole, so a small List or a search hides nothing. */
const SHORT_VIEW = 50;
const WIDTHS: Record<string, number> = { health_score: 112, stars: 108, language: 132, pushed_at: 124, starred_at: 116, lists: 170, topics: 150, forks: 104, usefulness_rating: 108 };
const NAME_MIN_WIDTH = 280;
const EDGE_WIDTH = 44;

const HIDDEN_KEY = "stard-hidden-columns";
const HIDDEN_AT_FIRST = ["starred_at", "lists", "topics", "forks", "usefulness_rating"];

function keptHidden(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "null");
    return Array.isArray(kept) ? kept : HIDDEN_AT_FIRST;
  } catch {
    return HIDDEN_AT_FIRST;
  }
}

/**
 * Health is the grouping until someone picks another, once most repos have a score. That is settled when the repos
 * first load, so a first scoring run never regroups the rows someone is reading.
 */
function useGroup(repos: Repo[], chosen: ViewState["group"]): string | null {
  const [mostScored, setMostScored] = useState<boolean | null>(null);
  const scored = repos.filter((repo) => repo.health_score !== null).length;
  if (mostScored === null && repos.length > 0) setMostScored(scored * 2 >= repos.length);
  if (chosen !== undefined) return chosen;
  return mostScored && scored > 0 ? HEALTH : null;
}

interface RepoTableProps {
  repos: Repo[];
  fields: Field[];
  state: ViewState;
  onStateChange: (state: ViewState) => void;
  onOpen: (repo: Repo) => void;
  renderActions: (repo: Repo) => ReactNode;
  renderBulkActions: (repos: Repo[], clear: () => void) => ReactNode;
}

export function RepoTable({ repos, fields, state: chosen, onStateChange, onOpen, renderActions, renderBulkActions }: RepoTableProps) {
  const group = useGroup(repos, chosen.group);
  const state = useMemo(() => ({ ...chosen, group }), [chosen, group]);
  const isDesktop = useIsDesktop();
  const [hidden, setHidden] = useState(keptHidden);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const { placed, waiting, release } = useHeldHealth(repos, fields, state);

  useEffect(() => void loadColumnPanel(), []);

  const context = useMemo(
    () => ({ repos, fields, state, change: (patch: Partial<ViewState>) => onStateChange({ ...chosen, page: 0, ...patch }) }),
    [repos, fields, state, chosen, onStateChange],
  );

  const rows = useMemo(() => sortRepos(filterRepos(placed, fields, state), fields, state.sort), [placed, fields, state]);
  const groupField = fields.find((field) => field.id === state.group);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(state.page, pages - 1);
  const groups = useMemo<RepoGroup[] | null>(() => (groupField ? groupRepos(rows, groupField, state.sort) : null), [rows, groupField, state.sort]);
  const current = useMemo(() => new Map(repos.map((repo) => [repo.id, repo])), [repos]);

  const selectedRepos = rows.filter((repo) => selected.has(repo.id));
  const clearSelection = () => setSelected(new Set());
  const toggle = (ids: string[], on: boolean) => {
    const next = new Set(selected);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    setSelected(next);
  };

  function changeHidden(next: string[]) {
    setHidden(next);
    try {
      localStorage.setItem(HIDDEN_KEY, JSON.stringify(next));
    } catch {
      // Storage is off: the choice lasts until the page closes.
    }
  }

  const body = {
    groups,
    pageRows: rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    live: (repo: Repo) => current.get(repo.id) ?? repo,
    selected, selecting: selectedRepos.length > 0, toggle, onOpen, renderActions,
  };

  return (
    <TableContext value={context}>
      <div className={cn("space-y-3", selectedRepos.length > 0 && "pb-20")}>
        <div className="flex items-center gap-2 md:gap-3">
          <ViewMenu hidden={hidden} setHidden={isDesktop ? changeHidden : undefined} />
          <SearchInput value={state.search} onChange={(search) => context.change({ search })} />
        </div>
        <Chips shown={rows.length} waiting={waiting} onRelease={release} />
        {rows.length === 0
          ? <NoRows />
          : isDesktop
            ? <DesktopTable key={state.group} columns={fields.filter((field) => !hidden.includes(field.id))} {...body} />
            : <PhoneList key={state.group} {...body} />}
        {!groups && pages > 1 && <Pager page={page} pages={pages} onPage={(next) => context.change({ page: next })} />}
        <SelectionBar
          count={selectedRepos.length}
          total={rows.length}
          onSelectAll={selectedRepos.length === rows.length ? undefined : () => toggle(rows.map((repo) => repo.id), true)}
          onClear={clearSelection}
        >
          {selectedRepos.length > 0 && renderBulkActions(selectedRepos.map(body.live), clearSelection)}
        </SelectionBar>
      </div>
    </TableContext>
  );
}

interface BodyProps {
  groups: RepoGroup[] | null;
  pageRows: Repo[];
  /** The repo as stored now, for a row placed by an older score. */
  live: (repo: Repo) => Repo;
  selected: ReadonlySet<string>;
  /** Some row in view is ticked, so a tap on a phone ticks instead of opening. */
  selecting: boolean;
  toggle: (ids: string[], on: boolean) => void;
  onOpen: (repo: Repo) => void;
  renderActions: (repo: Repo) => ReactNode;
}

function useGroupFolds(groups: RepoGroup[] | null) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [whole, setWhole] = useState<ReadonlySet<string>>(new Set());
  const short = (groups ?? []).reduce((total, group) => total + group.repos.length, 0) <= SHORT_VIEW;
  const isWhole = (group: RepoGroup) => short || whole.has(group.id) || group.repos.length <= GROUP_PREVIEW;
  const flip = (set: ReadonlySet<string>, id: string) => {
    const next = new Set(set);
    if (!next.delete(id)) next.add(id);
    return next;
  };
  return {
    isOpen: (group: RepoGroup) => !closed.has(group.id),
    toggleOpen: (group: RepoGroup) => setClosed(flip(closed, group.id)),
    rowsOf: (group: RepoGroup) => (closed.has(group.id) ? [] : isWhole(group) ? group.repos : group.repos.slice(0, GROUP_PREVIEW)),
    hasMore: (group: RepoGroup) => !closed.has(group.id) && !isWhole(group),
    showAll: (group: RepoGroup) => setWhole(flip(whole, group.id)),
  };
}

function GroupHeading({ group, open, onToggle }: { group: RepoGroup; open: boolean; onToggle: () => void }) {
  const { state } = useTable();
  const dot = group.color ?? (state.group === HEALTH ? "border border-muted-foreground" : null);
  return (
    <button type="button" aria-expanded={open} onClick={onToggle} className={cn("flex w-full items-center gap-2 rounded-sm text-left font-medium", FOCUS)}>
      <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", !open && "-rotate-90")} />
      {dot && <span className={cn("size-2.5 rounded-full", dot)} />}
      {group.label}
      <span className="text-xs font-normal tabular-nums text-muted-foreground">
        {group.note && `${group.note}, `}{formatNumber(group.repos.length)} {group.repos.length === 1 ? "repo" : "repos"}
      </span>
    </button>
  );
}

function DesktopTable({ columns, groups, pageRows, live, selected, toggle, onOpen, renderActions }: BodyProps & { columns: Field[] }) {
  const folds = useGroupFolds(groups);
  const shownIds = [...new Set((groups ? groups.flatMap(folds.rowsOf) : pageRows).map((repo) => repo.id))];
  const allShown = shownIds.length > 0 && shownIds.every((id) => selected.has(id));
  const span = columns.length + 2;
  const minWidth = columns.reduce((width, field) => width + (WIDTHS[field.id] ?? NAME_MIN_WIDTH), 2 * EDGE_WIDTH);

  const row = (placed: Repo) => {
    const repo = live(placed);
    const isSelected = selected.has(repo.id);
    return (
      <TableRow key={repo.id} data-state={isSelected ? "selected" : undefined} className="group/row">
        <TableCell className="pl-3">
          <Checkbox aria-label={`Select ${repo.full_name}`} checked={isSelected} onCheckedChange={(checked) => toggle([repo.id], checked === true)} />
        </TableCell>
        {columns.map((field) => (
          <TableCell key={field.id} className={cn("truncate", field.kind === "number" && "pr-7 text-right tabular-nums")}>
            <RepoCell field={field} repo={repo} onOpen={onOpen} />
          </TableCell>
        ))}
        <TableCell>{renderActions(repo)}</TableCell>
      </TableRow>
    );
  };

  return (
    <div className="rounded-lg border">
      <Table className="table-fixed" style={{ minWidth }}>
        <colgroup>
          <col style={{ width: EDGE_WIDTH }} />
          {columns.map((field) => <col key={field.id} style={{ width: WIDTHS[field.id] }} />)}
          <col style={{ width: EDGE_WIDTH }} />
        </colgroup>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-3">
              <Checkbox aria-label="Select the rows shown" checked={allShown} onCheckedChange={(checked) => toggle(shownIds, checked === true)} />
            </TableHead>
            {columns.map((field) => <ColumnHeader key={field.id} field={field} />)}
            <TableHead><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        {groups
          ? groups.map((group) => (
              <TableBody key={group.id} className="border-b last:border-0">
                <TableRow className="bg-muted/30 hover:bg-muted/30 has-aria-expanded:bg-muted/30">
                  <TableCell colSpan={span} className="px-3"><GroupHeading group={group} open={folds.isOpen(group)} onToggle={() => folds.toggleOpen(group)} /></TableCell>
                </TableRow>
                {folds.rowsOf(group).map(row)}
                {folds.hasMore(group) && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell />
                    <TableCell colSpan={span - 1}><TextButton onClick={() => folds.showAll(group)}>Show all {formatNumber(group.repos.length)}</TextButton></TableCell>
                  </TableRow>
                )}
              </TableBody>
            ))
          : <TableBody>{pageRows.map(row)}</TableBody>}
      </Table>
    </div>
  );
}

function ColumnHeader({ field }: { field: Field }) {
  const { state, change } = useTable();
  const noScores = useNoHealthScores();
  const sorted = state.sort.field === field.id ? state.sort.direction : null;
  const filter = state.filters[field.id];
  const filtered = filter !== undefined && isActive(filter);
  const isNumber = field.kind === "number";
  const onlyPanel = field.id === HEALTH && noScores;
  const Arrow = sorted === "asc" ? ArrowUp : ArrowDown;
  const name = field.label.toLowerCase();

  function sort() {
    const direction = sorted ? (sorted === "desc" ? "asc" : "desc") : firstDirection(field);
    change({ sort: { field: field.id, direction } });
  }

  return (
    <TableHead aria-sort={sorted ? (sorted === "desc" ? "descending" : "ascending") : undefined} className="relative">
      <div className={cn("-mx-1 flex items-center gap-0.5", isNumber && "justify-end")}>
        {!onlyPanel && (
          <button type="button" onClick={sort} title={sorted ? sortWords(field, sorted) : `Sort by ${name}`} className={cn("flex h-7 min-w-0 items-center gap-1 rounded-sm px-1 hover:text-primary", FOCUS)}>
            {sorted && isNumber && <Arrow className="size-3.5 text-primary" />}
            <span className="truncate">{field.label}</span>
            {sorted && !isNumber && <Arrow className="size-3.5 text-primary" />}
          </button>
        )}
        {field.kind !== "text" && (
          <Panel
            label={field.label}
            align="end"
            trigger={{
              "aria-label": `${field.label} options${filtered ? ", filtered" : ""}`,
              className: cn("flex h-7 min-w-5 items-center justify-center gap-1 rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground data-open:bg-muted", onlyPanel && "px-1 text-foreground", filtered && "text-primary", FOCUS),
              children: <>{onlyPanel && field.label}{filtered ? <FilterIcon className="size-3.5 fill-current" /> : <ChevronDown className="size-3.5" />}</>,
            }}
          >
            <ColumnPanel field={field} />
          </Panel>
        )}
      </div>
      {field.id === HEALTH && <ScoringLine />}
    </TableHead>
  );
}

function useScoringProgress() {
  const { repos } = useTable();
  const scoring = useScoringHealth();
  const scored = repos.filter((repo) => repo.health_score !== null).length;
  return scoring && scored < repos.length ? { scored, total: repos.length } : null;
}

function ScoringLine() {
  const progress = useScoringProgress();
  return progress && (
    <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 bg-muted">
      <span className="block h-full bg-primary transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${(100 * progress.scored) / progress.total}%` }} />
    </span>
  );
}

function PhoneList({ groups, pageRows, live, selected, selecting, toggle, onOpen, renderActions }: BodyProps) {
  const folds = useGroupFolds(groups);

  const row = (placed: Repo) => {
    const repo = live(placed);
    const isSelected = selected.has(repo.id);
    const toggleSelected = () => toggle([repo.id], !isSelected);
    return (
      <li key={repo.id} data-selected={isSelected || undefined} className="mobile-row" onClick={() => (selecting ? toggleSelected() : onOpen(repo))}>
        <RepoMobileRow repo={repo} state={{ selected: isSelected, toggleSelected, selecting }} actions={renderActions(repo)} />
      </li>
    );
  };

  if (!groups) return <ul className="-mx-4 divide-y border-y">{pageRows.map(row)}</ul>;
  return (
    <div className="-mx-4 border-b">
      {groups.map((group) => (
        <section key={group.id}>
          <div className="sticky top-0 z-10 border-y bg-background/85 px-4 py-2.5 text-sm backdrop-blur-md">
            <GroupHeading group={group} open={folds.isOpen(group)} onToggle={() => folds.toggleOpen(group)} />
          </div>
          <ul className="divide-y">{folds.rowsOf(group).map(row)}</ul>
          {folds.hasMore(group) && <TextButton className="min-h-11 px-4" onClick={() => folds.showAll(group)}>Show all {formatNumber(group.repos.length)}</TextButton>}
        </section>
      ))}
    </div>
  );
}

/** How many repos show, and every reason some don't, each one removable. */
function Chips({ shown, waiting, onRelease }: { shown: number; waiting: number; onRelease: () => void }) {
  const { repos, fields, state, change, setFilter } = useTable();
  const progress = useScoringProgress();
  const archived = repos.filter((repo) => repo.is_archived).length;
  const total = state.archived === "show" ? repos.length : state.archived === "only" ? archived : repos.length - archived;
  const grouped = fields.find((field) => field.id === state.group);
  const filtered = fields.filter((field) => state.filters[field.id]);

  return (
    <div className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
      <span className="mr-1 text-sm tabular-nums text-muted-foreground" aria-live="polite">
        {shown === total ? `${formatNumber(total)} ${total === 1 ? "repo" : "repos"}` : `${formatNumber(shown)} of ${formatNumber(total)} repos`}
      </span>
      {grouped && <Chip text={`Grouped by ${grouped.label.toLowerCase()}`} onRemove={() => change({ group: null })} />}
      {filtered.map((field) => <Chip key={field.id} text={`${field.label}: ${describeFilter(field, state.filters[field.id])}`} onRemove={() => setFilter(field.id, null)} />)}
      {state.archived === "hide" && archived > 0 && <Chip text={`${formatNumber(archived)} archived hidden`} onRemove={() => change({ archived: "show" })} />}
      {state.archived === "only" && <Chip text="Only archived" onRemove={() => change({ archived: "hide" })} />}
      {filtered.length > 1 && <TextButton onClick={() => change({ filters: {} })}>Clear filters</TextButton>}
      {progress && <span className="tabular-nums text-muted-foreground">Scoring health, {formatNumber(progress.scored)} of {formatNumber(progress.total)}</span>}
      {waiting > 0 && (
        <button type="button" onClick={onRelease} className={cn("h-7 rounded-full bg-primary/15 px-3 font-medium tabular-nums text-primary hover:bg-primary/25", FOCUS)}>
          Update order, {formatNumber(waiting)} new {waiting === 1 ? "score" : "scores"}
        </button>
      )}
    </div>
  );
}

function Chip({ text, onRemove }: { text: string; onRemove: () => void }) {
  return (
    <span className="flex h-7 max-w-full items-center rounded-full border bg-muted/40 pl-3">
      <span className="truncate" title={text}>{text}</span>
      <button type="button" aria-label={`Remove: ${text}`} onClick={onRemove} className={cn("flex h-full items-center rounded-full pr-2.5 pl-1.5 text-muted-foreground hover:text-foreground", FOCUS)}>
        <X className="size-3" />
      </button>
    </span>
  );
}

function NoRows() {
  const { repos, state, change } = useTable();
  const narrowed = state.search !== "" || Object.keys(state.filters).length > 0;
  const [text, action, patch]: [string, string, Partial<ViewState>] = narrowed
    ? ["No repos match.", "Clear search and filters", { filters: {}, search: "" }]
    : state.archived === "only"
      ? ["No archived repos here.", "Show the others", { archived: "hide" }]
      : ["Every repo here is archived.", "Show archived repos", { archived: "show" }];
  return (
    <div className="space-y-3 rounded-lg border py-12 text-center text-sm text-muted-foreground">
      {repos.length === 0 ? <p>No repos here yet.</p> : (
        <>
          <p>{text}</p>
          <Button variant="outline" size="sm" onClick={() => change(patch)}>{action}</Button>
        </>
      )}
    </div>
  );
}

function SearchInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative flex-1">
      <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input type="search" enterKeyHint="search" aria-label="Search repos" placeholder="Search" value={value} onChange={(event) => onChange(event.target.value)} className="h-10 pl-8 md:h-8 md:text-sm" />
      {value && (
        <Button variant="ghost" size="icon-sm" aria-label="Clear search" onClick={() => onChange("")} className="absolute top-1/2 right-0.5 -translate-y-1/2">
          <X className="text-muted-foreground" />
        </Button>
      )}
    </div>
  );
}

function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  return (
    <div className="flex items-center justify-center gap-1 md:justify-end">
      <Button variant="ghost" size="icon-lg" aria-label="Previous page" onClick={() => onPage(page - 1)} disabled={page === 0}><ChevronLeft /></Button>
      <span className="min-w-16 text-center text-sm tabular-nums text-muted-foreground">{page + 1} / {pages}</span>
      <Button variant="ghost" size="icon-lg" aria-label="Next page" onClick={() => onPage(page + 1)} disabled={page === pages - 1}><ChevronRight /></Button>
    </div>
  );
}
