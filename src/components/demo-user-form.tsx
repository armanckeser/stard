import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { demoSnapshotUser } from "@/lib/demo";
import { showUser } from "@/lib/show-user";
import { sameLogin, saveLogin, shownUser, useShownUser, visitorLogin } from "@/lib/visitor";

// Demo only: stands in for "Import Stars", which needs the server and a token.
export function DemoUserForm() {
  const [username, setUsername] = useState("");
  const showing = useShownUser();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");

  // A card in someone's README links here with ?user=<their name>, so a visitor lands on that person's
  // stars; without one, on their own once they have typed a name anywhere.
  useEffect(() => {
    const wanted = visitorLogin(new URLSearchParams(window.location.search).get("user"));
    if (wanted && !sameLogin(wanted, shownUser())) void load(wanted);
    // Runs once, for the address the page was opened with.
  }, []);

  async function load(name: string) {
    setLoading(true);
    setStatus("Reading stars...");
    try {
      const loaded = await showUser(name, setStatus);
      setUsername("");
      const read = loaded.lists === "unavailable"
        ? `${loaded.stars} recent stars from @${name}. Couldn't read their Lists.`
        : `${loaded.stars} recent stars and ${loaded.lists} Lists from @${name}.`;
      setStatus(loaded.missed ? `${read} Couldn't read the rest: ${loaded.missed}` : read);
      return true;
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Couldn't read those stars.");
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const name = username.trim().replace(/^@/, "");
    if (!name) return;
    if (await load(name)) saveLogin(name);
  }

  return (
    <div className="flex flex-col gap-1.5 sm:items-end">
      <form
        onSubmit={submit}
        className="flex w-full items-center gap-2 sm:w-auto"
      >
        <Input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Any GitHub username"
          aria-label="GitHub username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          className="h-10 min-w-0 flex-1 sm:h-9 sm:w-48 sm:flex-none"
        />
        <Button type="submit" className="h-10 sm:h-9" disabled={loading || !username.trim()}>
          {loading ? "Loading..." : "Load"}
        </Button>
      </form>
      <span className="text-xs text-muted-foreground">
        {status || (!showing ? "" : showing === demoSnapshotUser ? `An example: @${showing}'s stars` : `Showing @${showing}`)}
      </span>
    </div>
  );
}
