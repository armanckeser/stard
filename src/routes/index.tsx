import { createFileRoute, redirect, useNavigate, useSearch } from "@tanstack/react-router";
import { useLiveQuery } from "@tanstack/react-db";
import { useState, useMemo, useCallback, useEffect } from "react";
import { z } from "zod";
import { ChevronDown, Download } from "lucide-react";
import { DEMO } from "@/lib/demo";
import { sameLogin, savedLogin, useShownUser } from "@/lib/visitor";
import { APP_MODE } from "@/lib/mode";
import { importFromGitHub } from "@/lib/local-sync";
import { scoreHealth, useScoringHealth } from "@/lib/score-health";
import { DemoUserForm } from "@/components/demo-user-form";
import { PlayFirst } from "@/components/play-first";
import { AstralImportDialog } from "@/components/astral-import-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { RepoActions } from "@/components/repo-actions";
import { RepoDetailSheet } from "@/components/repo-detail-sheet";
import {
  repoCollection,
  listCollection,
  listItemCollection,
  type Repo,
} from "@/lib/collections";
import { RepoBulkActions } from "@/components/repo-table/bulk-actions";
import { AgentTip, TokenTip } from "@/components/header-tips";
import { tableSearchSchema } from "@/components/repo-table/fields";
import { RepoTable } from "@/components/repo-table/repo-table";

export const searchSchema = tableSearchSchema.extend({
  // Whose stars to show: read once by DemoUserForm when the page opens.
  user: z.string().optional(),
});

// The demo's bare address opens on the hub (/hub), which leads to every tool. Only when a
// visit starts there: the stars table stays one tap away, and a card's ?user= link,
// /organize or any other page a visit starts on leads to the stars.
const startedOnHome = DEMO && window.location.pathname === import.meta.env.BASE_URL && window.location.search === "";
let landed = false;

export const Route = createFileRoute("/")({
  component: AllStarsPage,
  validateSearch: searchSchema,
  beforeLoad: () => {
    const first = !landed;
    landed = true;
    if (startedOnHome && first) throw redirect({ to: "/hub" });
  },
});

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

let launchImportStarted = false;

class MissingTokenError extends Error {}

// GitHub ticks the scopes from the link; the token's name is typed by hand.
const NEW_TOKEN_URL = "https://github.com/settings/tokens/new?scopes=repo";

async function importFromServer(setProgress: (text: string) => void) {
  setProgress("Importing stars from GitHub...");
  const response = await fetch(`${API_URL}/api/import-stars`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  let job = await response.json();
  if (!response.ok && job.code === "no_token") throw new MissingTokenError();
  if (!response.ok) throw new Error(job.error ?? "Import failed");
  // The server imports in the background; poll until it settles.
  while (job.status === "running") {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    job = await (await fetch(`${API_URL}/api/import-stars`)).json();
    if (job.status === "running") setProgress(`Importing... ${job.imported} repos read`);
  }
  if (job.status === "error") throw new Error(job.error ?? "Import failed");
  setProgress(`Checked ${job.imported} repos and ${job.lists} lists.`);
}

async function importLocal(setProgress: (text: string) => void) {
  setProgress("Reading your stars and Lists from GitHub...");
  const { stars, lists } = await importFromGitHub();
  setProgress(`Read ${stars} stars and ${lists} lists.`);
}

// The most stars the demo loads for a visitor (demo-load-user.ts reads five pages of 100).
const MAX_STARS = 500;

/** The demo's first line about the stars on screen: how many are archived, when any are. */
function StarsLine({ repos }: { repos: Repo[] }) {
  const shown = useShownUser();
  const archived = repos.filter((repo) => repo.is_archived).length;
  if (archived === 0) return `${repos.length} starred repositories`;
  const whose = shown && !sameLogin(shown, savedLogin()) ? `@${shown}'s` : "your";
  return (
    <>
      {archived} of {whose} {repos.length} {repos.length === MAX_STARS ? "latest stars" : "stars"} {archived === 1 ? "is" : "are"} archived.
    </>
  );
}

/** The stars table, at "/" and at /organize (routes/organize.tsx). */
export function AllStarsPage() {
  const navigate = useNavigate();
  const searchParams = useSearch({ strict: false });

  const { data: repos } = useLiveQuery((q) =>
    q.from({ repoCollection }).select(({ repoCollection }) => repoCollection),
  );
  const { data: lists } = useLiveQuery((q) =>
    q.from({ listCollection }).select(({ listCollection }) => listCollection),
  );
  const { data: listItems } = useLiveQuery((q) =>
    q
      .from({ listItemCollection })
      .select(({ listItemCollection }) => listItemCollection),
  );

  const [importing, setImporting] = useState(false);
  const [astralOpen, setAstralOpen] = useState(false);
  const scoring = useScoringHealth();
  const [progress, setProgress] = useState("");
  const [needsToken, setNeedsToken] = useState(false);
  const [detailRepo, setDetailRepo] = useState<Repo | null>(null);

  const allRepos = useMemo(() => repos ?? [], [repos]);

  const listIdsByRepo = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const li of listItems ?? []) {
      const ids = map.get(li.repo_id) ?? [];
      ids.push(li.list_id);
      map.set(li.repo_id, ids);
    }
    return map;
  }, [listItems]);

  const listContext = useMemo(() => ({ lists: lists ?? [], listIdsByRepo }), [lists, listIdsByRepo]);
  const handleParamsChange = useCallback(
    (search: Record<string, string | number>) => navigate({ to: ".", search, replace: true }),
    [navigate],
  );

  async function handleImport() {
    setImporting(true);
    setNeedsToken(false);
    try {
      await (APP_MODE === "local" ? importLocal(setProgress) : importFromServer(setProgress));
    } catch (error) {
      if (error instanceof MissingTokenError) {
        setProgress("");
        setNeedsToken(true);
        return;
      }
      setProgress(
        `Error: ${error instanceof Error ? error.message : "Unknown"}`,
      );
      return;
    } finally {
      setImporting(false);
    }
    await scoreHealth("missing").catch((error: Error) => setProgress(`Your stars are in, but scoring their health stopped: ${error.message}`));
  }

  // The npx build opens already up to date: it reads GitHub once per launch.
  useEffect(() => {
    if (APP_MODE !== "local" || launchImportStarted) return;
    launchImportStarted = true;
    void handleImport();
  }, []);

  const renderActions = useCallback(
    (repo: Repo) => (
      <RepoActions repo={repo}>
        <RepoActions.AddToList
          repo={repo}
          lists={lists ?? []}
          listItems={listItems ?? []}
        />
        <RepoActions.Rate repo={repo} />
        <RepoActions.Separator />
        <RepoActions.OpenOnGithub url={repo.url} />
        <RepoActions.CopyUrl url={repo.url} />
        <RepoActions.Separator />
        <RepoActions.Unstar repo={repo} />
      </RepoActions>
    ),
    [lists, listItems],
  );

  return (
    <div className="flex flex-col gap-3 md:h-full md:gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              All Stars
            </h1>
            <p className="text-sm text-muted-foreground">
              {DEMO ? <StarsLine repos={allRepos} /> : `${allRepos.length} starred repositories`}
            </p>
          </div>
          <PlayFirst />
        </div>
        {DEMO ? (
          <div className="flex items-start gap-2">
            <AgentTip />
            <DemoUserForm />
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            {progress && <span className="text-xs text-muted-foreground">{progress}</span>}
            {needsToken && (
              <span className="text-xs text-muted-foreground">
                Needs a GitHub token.{" "}
                <a href={NEW_TOKEN_URL} target="_blank" rel="noopener" className="font-medium text-primary underline-offset-4 hover:underline">
                  Create one
                </a>{" "}
                (classic, repo scope), set it as GITHUB_TOKEN in the app's settings, and restart the app.
              </span>
            )}
            <AgentTip />
            <TokenTip />
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button disabled={importing || scoring} />}>
                <Download className="mr-2 h-4 w-4" />
                {importing ? "Importing..." : "Import Stars"}
                <ChevronDown className="ml-1 h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-auto min-w-48">
                <DropdownMenuItem onClick={handleImport}>From GitHub</DropdownMenuItem>
                {/* Astral tags attach to starred repos, so there is nothing to attach them to before a GitHub import. */}
                <DropdownMenuItem disabled={allRepos.length === 0} onClick={() => setAstralOpen(true)}>
                  From an Astral export
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {astralOpen && (
              <AstralImportDialog
                stored={{ repos: allRepos, lists: lists ?? [], list_items: listItems ?? [] }}
                onClose={() => setAstralOpen(false)}
              />
            )}
          </div>
        )}
      </div>

      <RepoTable
        repos={allRepos}
        listContext={listContext}
        params={searchParams}
        onParamsChange={handleParamsChange}
        onOpen={setDetailRepo}
        renderActions={renderActions}
        renderBulkActions={(selectedRepos, clearSelection) => (
          <RepoBulkActions
            selectedRepos={selectedRepos}
            lists={lists ?? []}
            listItems={listItems ?? []}
            clearSelection={clearSelection}
          />
        )}
      />

      <RepoDetailSheet
        repo={detailRepo}
        lists={lists ?? []}
        listItems={listItems ?? []}
        open={detailRepo !== null}
        onOpenChange={(open) => {
          if (!open) setDetailRepo(null);
        }}
      />
    </div>
  );
}
