import { DemoCredit } from "@/components/demo-credit";
import { DEMO } from "@/lib/demo";
import { REPO_URL } from "@/lib/published-list";
import { useSignInEnabled } from "@/lib/session";

const LINK = "font-medium text-foreground underline-offset-4 hover:underline";

/** Which version this is and where its source is, for anyone using it over a network (AGPL section 13), and that it isn't GitHub's own app. */
export function AboutStard() {
  const signInEnabled = useSignInEnabled();
  return (
    <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
      <p>
        Stard v{__APP_VERSION__}. Free and open source: <a href={REPO_URL} target="_blank" rel="noopener" className={LINK}>source code</a>. Not affiliated with GitHub.
      </p>
      {DEMO && <DemoCredit />}
      {signInEnabled && <a href="/auth/logout" className={LINK}>Sign out</a>}
    </div>
  );
}
