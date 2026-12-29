import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validLogin } from "@/lib/published-list";
import { saveLogin } from "@/lib/visitor";

const EXAMPLES = ["sindresorhus", "antfu", "gaearon"];

/**
 * Asks for the username a page is about. Only a name typed here is remembered as the visitor's
 * own: a shared link or an example is someone else's.
 */
export function UsernameForm({ value = "", action, examples, onPick }: { value?: string; action: ReactNode; examples?: boolean; onPick: (login: string) => void }) {
  const [typed, setTyped] = useState(value);
  const name = typed.trim().replace(/^@/, "");
  return (
    <div className="space-y-4">
      <form
        className="flex w-full gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!validLogin(name)) return;
          saveLogin(name);
          onPick(name);
        }}
      >
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Your GitHub username" aria-label="GitHub username" autoCapitalize="off" autoComplete="off" spellCheck={false} className="h-12 text-base" />
        <Button type="submit" className="h-12 px-5" disabled={!validLogin(name)}>{action}</Button>
      </form>
      {examples && (
        <p className="text-sm text-muted-foreground">
          No sign-in. Or try{" "}
          {EXAMPLES.map((example, i) => (
            <span key={example}>
              <button type="button" className="font-medium text-foreground underline-offset-4 hover:underline" onClick={() => { setTyped(example); onPick(example); }}>{example}</button>
              {i < EXAMPLES.length - 1 ? ", " : ""}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
