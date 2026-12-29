// The demo's lines in the About box: a demo note, privacy and the author credit. Rendered only in a demo
// build (see about-stard.tsx), so a self-hosted instance never shows them. This file is the one place the app names the
// author's site, which is why the publish gate's personal-domain rule is allowed for this file and nowhere else.
const linkClass = "font-medium text-foreground underline-offset-4 hover:underline";

export function DemoCredit() {
  return (
    <>
      <p>
        This is a demo. Changes stay in this tab.{" "}
        <a href="https://github.com/armanckeser/stard" className={linkClass}>Self-host to sync</a>.
      </p>
      <p>
        <a href="https://armanckeser.com/privacy#demos" target="_blank" rel="noopener" className={linkClass}>Privacy</a>
        {" · "}
        <a href="https://armanckeser.com" target="_blank" rel="noopener" className={linkClass}>by Armanc Keser</a>
      </p>
    </>
  );
}
