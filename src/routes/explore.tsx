import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useLiveQuery } from "@tanstack/react-db";
import { useMemo, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { BigRepos } from "@/components/explore/big-repos";
import { Health } from "@/components/explore/health";
import { Headline, StarDots, starredWords, ViewSwitch } from "@/components/explore/star-dots";
import { Years } from "@/components/explore/years";
import { RepoSheet } from "@/components/repo-sheet";
import { PostOnX, ShareSheet } from "@/components/share-buttons";
import { Button, buttonVariants } from "@/components/ui/button";
import { UsernameForm } from "@/components/username-form";
import { oldestGoing, repoName } from "@/lib/big-repos";
import { listCollection, listItemCollection, repoCollection, type ListItem, type Repo, type StarList } from "@/lib/collections";
import { DEMO } from "@/lib/demo";
import { MAX_STARS } from "@/lib/demo-load-user";
import { validLogin } from "@/lib/published-list";
import { CAN_SCORE_HEALTH } from "@/lib/score-health";
import { byLanguage, byLife, byList, capital, languageStory, lifeStory, lifeWords, listStory, ME, named, plain, YOU, yearOf, type Grouping, type Reading, type View, type Voice } from "@/lib/taste";
import { tasteLink } from "@/lib/taste-link";
import { yearTopics } from "@/lib/topics";
import { useStarsOf } from "@/lib/use-stars-of";
import { sameLogin, savedLogin, shownUser, visitorLogin } from "@/lib/visitor";
import { pageHead } from "@/lib/page-heads";

// Your taste: every star someone gave as one dot, and what the stars say together. On the public demo
// it opens on anyone (?user=), and before a name is typed on the owner's stars as an example.

const VIEWS: View[] = ["language", "alive", "lists"];

export const Route = createFileRoute("/explore")({
  head: () => pageHead("/explore"),
  component: TastePage,
  validateSearch: (search: Record<string, unknown>): { user?: string; by?: View } => ({
    user: typeof search.user === "string" && validLogin(search.user) ? search.user.trim() : undefined,
    by: VIEWS.find((view) => view === search.by && view !== "language"),
  }),
});

const NUMBER = new Intl.NumberFormat("en-US");

function TastePage() {
  const { user } = Route.useSearch();
  const navigate = useNavigate();
  const pick = (login: string) => void navigate({ to: "/explore", search: { user: login } });
  // Your own copy holds your own stars, whatever the address says.
  const login = DEMO ? visitorLogin(user) : undefined;
  return <Stars key={login?.toLowerCase() ?? ""} login={login} onPick={pick} />;
}

function Stars({ login, onPick }: { login: string | undefined; onPick: (login: string) => void }) {
  const stars = useStarsOf(login);
  const { data: repos, isLoading, isError } = useLiveQuery((q) => q.from({ repoCollection }).select(({ repoCollection }) => repoCollection));
  const { data: lists } = useLiveQuery((q) => q.from({ listCollection }).select(({ listCollection }) => listCollection));
  const { data: listItems } = useLiveQuery((q) => q.from({ listItemCollection }).select(({ listItemCollection }) => listItemCollection));

  if (stars.state === "failed") return <Ask title={stars.message} onPick={onPick} />;
  if (stars.state === "reading" || isLoading) {
    return (
      <div role="status" className="space-y-3">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">Reading {login ? `${login}'s` : "your"} stars</h1>
        <p className="min-h-6 text-muted-foreground">{stars.state === "reading" ? stars.status : ""}</p>
        <div className="hub-wait h-96 rounded-xl" />
      </div>
    );
  }
  if (isError) return <Empty title="Your stars couldn't be read" line="Reload the page to try again." />;
  if (!repos?.length) {
    return DEMO
      ? <Ask title="Your taste in GitHub stars" onPick={onPick} />
      : <Empty title="No stars here yet" line={<>Bring them in on <Link to="/organize" className="font-medium text-foreground underline underline-offset-4">All stars</Link>, then come back.</>} />;
  }
  return <Taste repos={repos} lists={lists ?? []} listItems={listItems ?? []} missed={stars.missed} onPick={onPick} />;
}

function Ask({ title, onPick }: { title: string; onPick: (login: string) => void }) {
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-xl flex-col justify-center gap-6">
      <h1 className="font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h1>
      <UsernameForm page="/explore" action="Show me" examples other={savedLogin() !== undefined} onPick={onPick} />
    </div>
  );
}

function Empty({ title, line }: { title: string; line: React.ReactNode }) {
  return (
    <div className="flex min-h-[60dvh] flex-col justify-center gap-2">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      <p className="text-muted-foreground">{line}</p>
    </div>
  );
}

type TasteProps = {
  repos: Repo[];
  lists: StarList[];
  listItems: ListItem[];
  missed: string | null;
  onPick: (login: string) => void;
};

function Taste({ repos, lists, listItems, missed, onPick }: TasteProps) {
  const { by = "language" } = Route.useSearch();
  const navigate = useNavigate();
  const [now] = useState(() => Date.now());
  const [openId, setOpenId] = useState<string | null>(null);
  const onOpen = (repo: Repo) => setOpenId(repo.id);

  const person = DEMO ? shownUser() : null;
  const mine = person === null || sameLogin(savedLogin(), person);
  const more = DEMO && (repos.length >= MAX_STARS || missed !== null);

  const groupings = useMemo(() => {
    const byLists = byList(repos, lists, listItems);
    return { language: byLanguage(repos), alive: byLife(repos, now), ...(byLists ? { lists: byLists } : {}) } as Record<"language" | "alive", Grouping> & { lists?: Grouping };
  }, [repos, lists, listItems, now]);
  const years = useMemo(() => yearTopics(repos), [repos]);

  const grouping = groupings[by] ?? groupings.language;
  const readingIn = (voice: Voice): Reading => ({ voice, now, more });
  const voice = mine ? YOU : named(person);
  const reading = readingIn(voice);
  const story = (view: Grouping, as: Voice) =>
    view.view === "alive" ? lifeStory(repos, readingIn(as)) : view.view === "lists" ? listStory(repos, view, readingIn(as)) : languageStory(repos, readingIn(as));

  // A private List keeps its name out of a post.
  const shared = grouping.view === "lists" ? (byList(repos, lists.filter((list) => !list.is_private), listItems) ?? groupings.language) : grouping;
  const speaker = mine ? ME : voice;
  const post = `${plain(story(shared, speaker))}. ${capital(speaker)} GitHub stars, one dot each:`;

  const dated = repos.flatMap((repo) => repo.starred_at ?? []).sort();
  const oldest = oldestGoing(repos, now);
  const languageColor = (language: string) => groupings.language.groups.find((group) => group.id === language)?.color;

  return (
    <div className="mx-auto max-w-5xl space-y-14 pb-10">
      <div className="space-y-6">
        {!mine && (
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
            <p className="max-w-lg text-pretty">
              Report for <b>@{person}</b>
            </p>
            {savedLogin()
              ? <Button variant="outline" onClick={() => onPick(savedLogin()!)}>Back to your stars</Button>
              : <div className="w-full sm:w-96"><UsernameForm page="/explore" action="Show me" onPick={onPick} /></div>}
          </div>
        )}
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="max-w-2xl space-y-2">
            <Headline phrase={story(grouping, voice)} grouping={grouping} />
            {missed && <p role="alert">Latest {NUMBER.format(repos.length)} stars only: {missed}</p>}
          </div>
          <Share text={post} login={person ?? savedLogin()} view={shared.view} />
        </div>
        <ViewSwitch
          views={[{ id: "language", label: "Language" }, { id: "alive", label: "Still alive" }, ...(groupings.lists ? [{ id: "lists" as const, label: mine ? "Your Lists" : "Lists" }] : [])]}
          view={grouping.view}
          onView={(view) => void navigate({ to: "/explore", search: (before) => ({ ...before, by: view === "language" ? undefined : view }), replace: true })}
        />
        <StarDots key={grouping.view} repos={repos} grouping={grouping} now={now} onOpen={onOpen} />
      </div>

      <Years years={years} colorOf={languageColor} cut={more && dated.length > 0 ? yearOf({ starred_at: dated[0] }) : null} />
      <BigRepos repos={repos} reading={reading} onOpen={onOpen} />

      {oldest.length > 0 && (
        <section>
          <h2 className="mb-5 font-display text-2xl font-bold sm:text-3xl">{more ? "The oldest of these still going" : `${capital(voice)} oldest stars still going`}</h2>
          <ol>
            {oldest.map((repo) => (
              <li key={repo.id} className="border-t">
                <button type="button" onClick={() => onOpen(repo)} className="flex w-full flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 py-3.5 text-left outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring">
                  <b className="text-lg wrap-anywhere">{repoName(repo)}</b>
                  <span className="text-muted-foreground">{starredWords(repo)}, {lifeWords(repo, now)}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      {CAN_SCORE_HEALTH && <Health repos={repos} />}

      {DEMO && mine && (
        <section className="max-w-xl space-y-3 border-t pt-6">
          <h2 className="font-display text-2xl font-bold">Look up someone else</h2>
          <UsernameForm page="/explore" action="Show me" other onPick={onPick} />
        </section>
      )}

      <RepoSheet repo={repos.find((repo) => repo.id === openId) ?? null} lists={lists} listItems={listItems} open={openId !== null} onOpenChange={(open) => !open && setOpenId(null)} />
    </div>
  );
}

/** A post of the headline. Your own copy doesn't know your username, and the link needs one to open on you, so it asks once. */
function Share({ text, login: known, view }: { text: string; login: string | undefined; view: View }) {
  const [login, setLogin] = useState(known);
  const [asking, setAsking] = useState(false);
  if (!login) {
    return asking
      ? <div className="w-full space-y-2 sm:w-96"><UsernameForm page="/explore" action="Make the link" onPick={setLogin} /></div>
      : <Button variant="outline" size="sm" onClick={() => setAsking(true)}>Share</Button>;
  }
  const url = tasteLink(login, view);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ShareSheet text={text} url={url} className={buttonVariants({ size: "sm" })} />
      <PostOnX text={text} url={url} className={buttonVariants({ variant: "outline", size: "sm" })} />
      <CopyButton text={url} label="Copy link" />
    </div>
  );
}
