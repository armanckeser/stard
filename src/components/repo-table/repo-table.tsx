import { memo, type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { type Field, type Group, type Params, readAddress, valuesOf, type ViewState, writeAddress } from "@armanckeser/dataview";
import { DataViewProvider, type RowProps, type RowSelection, useDataView, useDataViewContext, useRows, useSelection } from "@armanckeser/dataview/react";
import { ariaSort, Checkbox, Choice, ColumnHeading, FilterChips, GroupHeading, type MenuFor, NoRows, preloadFilters, SearchField, SelectionBar, TextButton, ViewMenu, formatNumber } from "@armanckeser/dataview/ui";
import { Button } from "@/components/ui/button";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useIsDesktop } from "@/hooks/use-media-query";
import type { Repo } from "@/lib/collections";
import { useDrawn, useOnceLive } from "@/lib/drawn";
import { CAN_SCORE_HEALTH, scoreHealth, useScoringHealth } from "@/lib/score-health";
import { useTags } from "@/lib/tags";
import { cn } from "@/lib/utils";
import { RepoCell } from "./columns";
import { type Archived, archivedOf, archivedParam, HEALTH, HIDDEN_AT_FIRST, type ListContext, NOUN, repoView, toSearch, withArchived } from "./fields";
import { RepoMobileRow } from "./mobile-row";
import { useHeldHealth } from "./use-held-health";

/** Rows drawn at first, and again each time the end comes near: a thousand at once would make the first paint slow. */
const ROWS_AT_ONCE = 60;
const GROUP_PREVIEW = 5;
/** A view this short shows its groups whole, so a small List or a search hides nothing. */
const SHORT_VIEW = 50;
const WIDTHS: Record<string, number> = { health_score: 112, stars: 108, language: 132, pushed_at: 124, starred_at: 116, lists: 170, tags: 160, topics: 150, forks: 104, usefulness_rating: 108 };
const NAME_MIN_WIDTH = 280;
const EDGE_WIDTH = 44;
/** Measured: 20 repos take GitHub 2.1 to 2.4 seconds, then a second goes by before the next 20. */
const SCORED_PER_SECOND = 6;
const ROW_FOCUS = "outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";

const HIDDEN_KEY = "stard-hidden-columns";

function keptHidden(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "null");
    return Array.isArray(kept) ? kept : HIDDEN_AT_FIRST;
  } catch {
    return HIDDEN_AT_FIRST;
  }
}

function keepHidden(hidden: string[]) {
  try {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(hidden));
  } catch {
    // Storage is off: the choice lasts until the page closes.
  }
}

/**
 * Health is the grouping until someone picks another, once most repos have a score. That is settled when the repos
 * first load, so a first scoring run never regroups the rows someone is reading.
 */
function useStartGroup(repos: Repo[]): string | null {
  const [mostScored, setMostScored] = useState<boolean | null>(null);
  const scored = repos.filter((repo) => repo.health_score !== null).length;
  if (mostScored === null && repos.length > 0) setMostScored(scored * 2 >= repos.length);
  return mostScored && scored > 0 ? HEALTH : null;
}

const ARCHIVED: { value: Archived; label: string }[] = [
  { value: "hide", label: "Hide" },
  { value: "show", label: "Show" },
  { value: "only", label: "Only archived" },
];

interface RepoTableProps {
  repos: Repo[];
  /** The Lists, on the page that can show a List column. */
  listContext?: ListContext;
  /** The page's address, which holds the view. */
  params: Params;
  onParamsChange: (params: Record<string, string | number>) => void;
  onOpen: (repo: Repo) => void;
  renderActions: (repo: Repo) => ReactNode;
  renderBulkActions: (repos: Repo[], clear: () => void) => ReactNode;
}

export function RepoTable({ repos, listContext, params, onParamsChange, onOpen, renderActions, renderBulkActions }: RepoTableProps) {
  const isDesktop = useIsDesktop();
  const scoring = useScoringHealth();
  // Nothing has a score and none is on the way, so sorting, filtering or grouping by health would do nothing.
  const noScores = !scoring && repos.length > 0 && repos.every((repo) => repo.health_score === null);
  const tags = useTags();
  const view = useMemo(() => repoView(listContext, { scored: !noScores, tags }), [listContext, noScores, tags]);
  const startGroup = useStartGroup(repos);
  const [keptColumns, setHidden] = useState(keptHidden);
  const hidden = useOnceLive(keptColumns, HIDDEN_AT_FIRST);
  const drawn = useDrawn();
  const base = useMemo<ViewState>(() => ({
    ...view.defaults,
    group: view.field(HEALTH)?.group ? startGroup : null,
    columns: view.fields.filter((field) => !hidden.includes(field.id)).map((field) => field.id),
  }), [view, startGroup, hidden]);

  const archived = archivedOf(params.archived);
  const inView = useMemo(() => withArchived(repos, archived), [repos, archived]);
  // The held scores need the view before useDataView reads it, so the address is read here too.
  const addressKey = JSON.stringify(params);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const state = useMemo(() => readAddress(view, params, base), [view, addressKey, base]);
  const { placed, waiting, release } = useHeldHealth(inView, view, state, archived);

  useEffect(preloadFilters, []);

  // Column choices outlive the address: they are kept on this device, the way the table drew them before.
  function write(next: Record<string, string>, nextArchived = archived) {
    const { columns, ...rest } = next;
    if (columns !== undefined) {
      const shown = readAddress(view, { columns }, base).columns ?? [];
      const others = hidden.filter((id) => !view.field(id));
      const nextHidden = [...others, ...view.fields.filter((field) => !shown.includes(field.id)).map((field) => field.id)];
      setHidden(nextHidden);
      keepHidden(nextHidden);
    }
    onParamsChange(toSearch({ ...rest, ...archivedParam(nextArchived) }));
  }
  const dv = useDataView(view, { rows: placed, base, params, onParamsChange: write });
  const setArchived = (next: Archived) => write(writeAddress(view, dv.state, base), next);

  const groups = dv.result.groups;
  const order = useMemo(() => (groups ?? [{ rows: dv.result.rows }]).flatMap((group) => group.rows.map((repo) => repo.id)), [groups, dv.result.rows]);
  const selection = useSelection(order);
  const current = useMemo(() => new Map(repos.map((repo) => [repo.id, repo])), [repos]);

  const root = useRef<HTMLDivElement>(null);
  const viewKey = JSON.stringify([dv.state.sort, dv.state.group, dv.state.filters, dv.state.search, archived]);
  const lastView = useRef(viewKey);
  useEffect(() => {
    if (lastView.current === viewKey) return;
    lastView.current = viewKey;
    backToTop(root.current!);
  }, [viewKey]);

  const body: BodyProps = {
    viewKey,
    groups,
    rows: dv.result.rows,
    live: (repo) => current.get(repo.id) ?? repo,
    selection,
    onOpen,
    renderActions,
  };
  const menuFor: MenuFor<Repo> = (field) => (field.id === HEALTH && noScores ? <NoHealthScores count={repos.length} /> : undefined);
  const progress = scoring && repos.some((repo) => repo.health_score === null)
    ? { scored: repos.filter((repo) => repo.health_score !== null).length, total: repos.length }
    : null;
  const archivedCount = repos.filter((repo) => repo.is_archived).length;
  const ticked = selection.ids.flatMap((id) => current.get(id) ?? []);

  return (
    <DataViewProvider value={dv}>
      <div ref={root} className="flex flex-col md:min-h-0 md:flex-1">
        {/* On a phone the page scrolls and this stays at its top; -top-4 undoes the page's own padding. */}
        <div className="sticky -top-4 z-20 -mx-4 flex h-26 shrink-0 flex-col gap-3 bg-background px-4 pt-3 md:static md:mx-0 md:h-auto md:px-0 md:pt-0 md:pb-3">
          <div className="flex items-center gap-2 md:gap-3">
            <ViewMenu noun={NOUN} columns={isDesktop} menuFor={menuFor}>
              <section className="space-y-2">
                <h3 className="font-medium">Archived repos</h3>
                <Choice label="Archived repos" value={archived} options={ARCHIVED} onChange={setArchived} />
              </section>
            </ViewMenu>
            <SearchField label="Search repos" />
          </div>
          <FilterChips
            noun={NOUN}
            before={(
              <>
                {waiting > 0 && (
                  <button type="button" onClick={release} className="h-7 rounded-full bg-primary/15 px-3 font-medium tabular-nums text-primary outline-none hover:bg-primary/25 focus-visible:ring-3 focus-visible:ring-ring/50">
                    Update order, {formatNumber(waiting)} new {waiting === 1 ? "score" : "scores"}
                  </button>
                )}
                {progress && <span className="tabular-nums text-muted-foreground">Scoring health, {formatNumber(progress.scored)} of {formatNumber(progress.total)}</span>}
              </>
            )}
            after={(
              <>
                {archived === "hide" && archivedCount > 0 && <Chip text={`${formatNumber(archivedCount)} archived hidden`} onRemove={() => setArchived("show")} />}
                {archived === "only" && <Chip text="Only archived" onRemove={() => setArchived("hide")} />}
              </>
            )}
          />
        </div>
        {dv.result.rows.length === 0
          ? <NoRows noun={NOUN} empty={repos.length > 0 ? <AllArchived archived={archived} onChange={setArchived} /> : undefined} />
          : (
            // A drawn page doesn't know its screen yet, so it holds both and the width picks one.
            <>
              <div className="hidden md:contents">{(drawn || isDesktop) && <DesktopTable key={dv.state.group} columns={dv.columns} scoring={progress} menuFor={menuFor} noScores={noScores} {...body} />}</div>
              <div className="md:hidden">{(drawn || !isDesktop) && <PhoneList key={dv.state.group} {...body} />}</div>
            </>
          )}
        {selection.count > 0 && <div className="h-20 shrink-0" />}
        <SelectionBar selection={selection} total={new Set(order).size} label="Selected repos" className="selection-bar md:left-64">
          {selection.count > 0 && renderBulkActions(ticked, selection.clear)}
        </SelectionBar>
      </div>
    </DataViewProvider>
  );
}

function Chip({ text, onRemove }: { text: string; onRemove: () => void }) {
  return (
    <span className="flex h-7 max-w-full items-center rounded-full border bg-muted/40 pl-3">
      <span className="truncate" title={text}>{text}</span>
      <button type="button" aria-label={`Remove: ${text}`} onClick={onRemove} className="flex h-full items-center rounded-full pr-2.5 pl-1.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
        <X className="size-3" />
      </button>
    </span>
  );
}

function AllArchived({ archived, onChange }: { archived: Archived; onChange: (archived: Archived) => void }) {
  const [text, action, next]: [string, string, Archived] = archived === "only"
    ? ["No archived repos here.", "Show the others", "hide"]
    : ["Every repo here is archived.", "Show archived repos", "show"];
  return (
    <>
      <p>{text}</p>
      <Button variant="outline" size="sm" onClick={() => onChange(next)}>{action}</Button>
    </>
  );
}

function NoHealthScores({ count }: { count: number }) {
  return (
    <div className="space-y-3">
      <p className="font-medium">No health scores yet</p>
      <p className="text-muted-foreground">
        A score from 0 to 10 combines recent commits, issues, contributors, star growth and releases.{" "}
        {CAN_SCORE_HEALTH
          ? `Scoring takes about ${formatNumber(Math.ceil(count / SCORED_PER_SECOND))} seconds.`
          : "Reading those needs a GitHub token, so these stars have no scores in the demo. Run Stard yourself to score your own."}
      </p>
      {CAN_SCORE_HEALTH && (
        <Button size="sm" className="w-full" onClick={() => scoreHealth("missing").catch((error: Error) => toast.error(`Couldn't score health: ${error.message}`))}>
          Score {formatNumber(count)} repos
        </Button>
      )}
    </div>
  );
}

interface BodyProps {
  groups: Group<Repo>[] | null;
  rows: Repo[];
  /** Changes when the sort, filters or grouping do. */
  viewKey: string;
  /** The repo as stored now, for a row placed by an older score. */
  live: (repo: Repo) => Repo;
  selection: RowSelection;
  onOpen: (repo: Repo) => void;
  renderActions: (repo: Repo) => ReactNode;
}

/** The scroller a row lives in: the table's own box on a wide screen, the page on a phone. */
const scrollerOf = (element: Element) => element.closest("[data-rows-box], main");

/** A new sort or filter starts from its first row. */
function backToTop(root: HTMLElement) {
  root.querySelector("[data-rows-box]")?.scrollTo({ top: 0 });
  const page = root.closest("main");
  if (page && root.getBoundingClientRect().top < page.getBoundingClientRect().top) root.scrollIntoView({ block: "start" });
}

interface Section {
  /** Null for the one section of a flat list. */
  group: Group<Repo> | null;
  open: boolean;
  /** The rows drawn, each with its place among every row drawn, which is how the keyboard moves. */
  repos: { repo: Repo; index: number }[];
  hasMore: boolean;
}

/** What to draw now: each group's rows, cut off where the reader hasn't scrolled yet. `end` goes after the last row. */
function useSections(groups: Group<Repo>[] | null, rows: Repo[], viewKey: string) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [whole, setWhole] = useState<ReadonlySet<string>>(new Set());
  const [drawn, setDrawn] = useState({ viewKey, rows: ROWS_AT_ONCE });
  if (drawn.viewKey !== viewKey) setDrawn({ viewKey, rows: ROWS_AT_ONCE });

  const short = (groups ?? []).reduce((total, group) => total + group.rows.length, 0) <= SHORT_VIEW;
  const sections: Section[] = [];
  const ids: string[] = [];
  let room = drawn.rows;
  let cut = false;
  for (const group of groups ?? [null]) {
    if (room <= 0) {
      cut = true;
      break;
    }
    const open = !group || !closed.has(group.key);
    const all = !group || short || whole.has(group.key) || group.rows.length <= GROUP_PREVIEW;
    const members = group ? group.rows : rows;
    const wanted = !open ? [] : all ? members : members.slice(0, GROUP_PREVIEW);
    const repos = wanted.slice(0, room).map((repo) => ({ repo, index: ids.push(repo.id) - 1 }));
    cut = repos.length < wanted.length;
    room -= repos.length + 1;
    sections.push({ group, open, repos, hasMore: open && !all });
  }

  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!cut) return;
    const observer = new IntersectionObserver(
      (entries) => { if (entries[entries.length - 1].isIntersecting) setDrawn((now) => ({ ...now, rows: now.rows + ROWS_AT_ONCE })); },
      { root: scrollerOf(end.current!), rootMargin: "1000px 0px" },
    );
    observer.observe(end.current!);
    return () => observer.disconnect();
  }, [cut, drawn]);

  const flip = (set: ReadonlySet<string>, id: string) => {
    const next = new Set(set);
    if (!next.delete(id)) next.add(id);
    return next;
  };
  return {
    sections,
    ids,
    end: cut ? end : null,
    toggleOpen: (group: Group<Repo>) => setClosed(flip(closed, group.key)),
    showAll: (group: Group<Repo>) => setWhole(flip(whole, group.key)),
  };
}

const End = ({ end }: { end: RefObject<HTMLDivElement | null> | null }) => end && <div ref={end} aria-hidden className="h-px" />;

/** Keyboard, mouse and touch over the rows drawn; a press opens the repo, a hold on a phone starts ticking. */
function useRepoRows(ids: string[], { live, rows, selection, onOpen }: BodyProps, headerRows: number) {
  const byId = useMemo(() => new Map(rows.map((repo) => [repo.id, repo])), [rows]);
  return useRows({
    ids,
    selection,
    label: "Starred repos",
    headerRows,
    onOpen: (id) => {
      const repo = byId.get(id);
      if (repo) onOpen(live(repo));
    },
  });
}

type RowItemProps = RowProps & { repo: Repo; selected: boolean; toggle: RowSelection["toggle"]; onOpen: (repo: Repo) => void; renderActions: (repo: Repo) => ReactNode };

// Rows pile up as someone scrolls, so ticking one must not draw the others again.
const DesktopRow = memo(function DesktopRow({ repo, selected, columns, toggle, onOpen, renderActions, ...row }: RowItemProps & { columns: Field<Repo>[] }) {
  return (
    <TableRow {...row} data-state={selected ? "selected" : undefined} className={cn("group/row cursor-default", ROW_FOCUS)}>
      <TableCell role="gridcell" className="pl-3">
        <Checkbox aria-label={`Select ${repo.full_name}`} checked={selected} onCheckedChange={(checked) => toggle(repo.id, checked === true)} />
      </TableCell>
      {columns.map((field) => (
        <TableCell role="gridcell" key={field.id} className={cn("truncate", field.kind === "number" && "pr-7 text-right tabular-nums")}>
          <RepoCell field={field} repo={repo} onOpen={onOpen} />
        </TableCell>
      ))}
      <TableCell role="gridcell">{renderActions(repo)}</TableCell>
    </TableRow>
  );
});

const PhoneRow = memo(function PhoneRow({ repo, selected, selecting, tags, toggle, renderActions, ...row }: Omit<RowItemProps, "onOpen"> & { selecting: boolean; tags: string }) {
  return (
    <li {...row} className={cn("mobile-row", ROW_FOCUS)}>
      <RepoMobileRow repo={repo} tags={tags} state={{ selected, toggleSelected: () => toggle(repo.id), selecting }} actions={renderActions(repo)} />
    </li>
  );
});

function DesktopTable({ columns, scoring, menuFor, noScores, ...body }: BodyProps & { columns: Field<Repo>[]; scoring: { scored: number; total: number } | null; menuFor: MenuFor<Repo>; noScores: boolean }) {
  const { groups, rows, viewKey, live, selection, onOpen, renderActions } = body;
  const dv = useDataViewContext<Repo>();
  const { sections, ids, end, toggleOpen, showAll } = useSections(groups, rows, viewKey);
  const grid = useRepoRows(ids, body, 1);
  const span = columns.length + 2;
  const minWidth = columns.reduce((width, field) => width + (WIDTHS[field.id] ?? NAME_MIN_WIDTH), 2 * EDGE_WIDTH);
  const dot = dv.state.group === HEALTH ? "border border-muted-foreground" : undefined;

  return (
    <div data-rows-box className="relative overflow-auto overscroll-x-contain scroll-pt-20 rounded-lg border md:min-h-80">
      <table {...grid.gridProps} className="w-full table-fixed text-sm" style={{ minWidth }}>
        <colgroup>
          <col style={{ width: EDGE_WIDTH }} />
          {columns.map((field) => <col key={field.id} style={{ width: WIDTHS[field.id] }} />)}
          <col style={{ width: EDGE_WIDTH }} />
        </colgroup>
        <TableHeader className="sticky top-0 z-20 bg-background shadow-[0_1px_0_var(--border)]">
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-3">
              <Checkbox aria-label={`Select all ${formatNumber(rows.length)}`} checked={selection.allSelected} onCheckedChange={(checked) => (checked ? selection.selectAll() : selection.ids.forEach((id) => selection.toggle(id, false)))} />
            </TableHead>
            {columns.map((field) => (
              <TableHead key={field.id} aria-sort={ariaSort(dv.state.sort, field)} className="relative">
                <ColumnHeading field={field} noun={NOUN} menuOnly={field.id === HEALTH && noScores} menuFor={menuFor} />
                {field.id === HEALTH && scoring && <ScoringLine {...scoring} />}
              </TableHead>
            ))}
            <TableHead><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        {sections.map(({ group, open, repos, hasMore }) => (
          <TableBody key={group?.key ?? "all"} data-group className="-scroll-mt-10 border-b last:border-0">
            {group && (
              <TableRow className="hover:bg-transparent has-aria-expanded:bg-transparent">
                <TableCell colSpan={span} className="sticky top-10 z-10 bg-[color-mix(in_oklab,var(--muted)_30%,var(--background))] px-3 shadow-[0_1px_0_var(--border)]">
                  <GroupHeading group={group} folded={!open} onToggle={() => toggleOpen(group)} noun={NOUN} dot={dot} />
                </TableCell>
              </TableRow>
            )}
            {repos.map(({ repo, index }) => (
              <DesktopRow
                key={repo.id}
                {...grid.rowProps(index)}
                repo={live(repo)}
                selected={selection.isSelected(repo.id)}
                columns={columns}
                toggle={selection.toggle}
                onOpen={onOpen}
                renderActions={renderActions}
              />
            ))}
            {group && hasMore && (
              <TableRow className="hover:bg-transparent">
                <TableCell />
                <TableCell colSpan={span - 1}><TextButton onClick={() => showAll(group)}>Show all {formatNumber(group.rows.length)}</TextButton></TableCell>
              </TableRow>
            )}
          </TableBody>
        ))}
      </table>
      <End end={end} />
    </div>
  );
}

function ScoringLine({ scored, total }: { scored: number; total: number }) {
  return (
    <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 bg-muted">
      <span className="block h-full bg-primary transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${(100 * scored) / total}%` }} />
    </span>
  );
}

function PhoneList(body: BodyProps) {
  const { groups, rows, viewKey, live, selection, renderActions } = body;
  const dv = useDataViewContext<Repo>();
  const { sections, ids, end, toggleOpen, showAll } = useSections(groups, rows, viewKey);
  const grid = useRepoRows(ids, body, 0);
  const field = dv.view.field("tags");
  const tagField = field?.kind === "option" ? field : undefined;
  const dot = dv.state.group === HEALTH ? "border border-muted-foreground" : undefined;

  return (
    <div {...grid.gridProps} className="-mx-4 border-b">
      {sections.map(({ group, open, repos, hasMore }) => (
        <section key={group?.key ?? "all"} data-group className="scroll-mt-26">
          {group && (
            <div className="sticky top-22 z-10 border-y bg-background px-4 py-2.5 text-sm">
              <GroupHeading group={group} folded={!open} onToggle={() => toggleOpen(group)} noun={NOUN} dot={dot} />
            </div>
          )}
          <ul role="rowgroup" className={cn("divide-y", !group && "border-t")}>
            {repos.map(({ repo, index }) => (
              <PhoneRow
                key={repo.id}
                {...grid.rowProps(index)}
                repo={live(repo)}
                selected={selection.isSelected(repo.id)}
                selecting={selection.selecting}
                tags={tagField ? valuesOf(tagField, repo).map((id) => tagField.nameOf?.(id) ?? id).join(", ") : ""}
                toggle={selection.toggle}
                renderActions={renderActions}
              />
            ))}
          </ul>
          {group && hasMore && <TextButton className="min-h-11 px-4" onClick={() => showAll(group)}>Show all {formatNumber(group.rows.length)}</TextButton>}
        </section>
      ))}
      <End end={end} />
    </div>
  );
}
