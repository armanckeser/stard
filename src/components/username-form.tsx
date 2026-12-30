import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validLogin } from "@/lib/published-list";
import { saveLogin } from "@/lib/visitor";

const EXAMPLES = ["sindresorhus", "antfu", "gaearon"];

/** What someone typed into a drawn page before its script ran is theirs: `onFound` gets it. */
export function useTypedEarly(onFound: (typed: string) => void) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (input.current?.value) onFound(input.current.value);
    // Once, when the page comes alive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return input;
}

/**
 * Asks for the username a page is about. A name typed as "Your GitHub username" is remembered as the
 * visitor's own; an example, or a name looked up with `other`, is someone else's. `page` is the address
 * that takes ?user=, so the form and the examples work before the script does.
 */
export function UsernameForm({ action, page, examples, other = false, onPick }: { action: ReactNode; page: string; examples?: boolean; other?: boolean; onPick: (login: string) => void }) {
  const [typed, setTyped] = useState("");
  const input = useTypedEarly(setTyped);
  const name = typed.trim().replace(/^@/, "");
  return (
    <div className="space-y-4">
      <form
        action={page}
        data-own-name={other ? undefined : ""}
        className="flex w-full gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!validLogin(name)) return input.current?.focus();
          if (!other) saveLogin(name);
          onPick(name);
        }}
      >
        <Input ref={input} name="user" required value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={other ? "Any GitHub username" : "Your GitHub username"} aria-label="GitHub username" autoCapitalize="off" autoComplete="off" spellCheck={false} className="h-12 text-base" />
        <Button type="submit" className="h-12 px-5">{action}</Button>
      </form>
      {examples && (
        <p className="text-sm">
          Try{" "}
          {EXAMPLES.map((example, i) => (
            <span key={example}>
              <a href={`${page}?user=${example}`} className="font-medium text-foreground underline-offset-4 hover:underline" onClick={(event) => { event.preventDefault(); setTyped(example); onPick(example); }}>{example}</a>
              {i < EXAMPLES.length - 1 ? ", " : ""}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
