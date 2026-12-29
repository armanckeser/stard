import { Share2 } from "lucide-react";

// One tap from a result to a post: X's post box filled in, and on a phone the share sheet.

/** The address that opens X's post box with `text` and `url` filled in. */
export const xPostLink = (text: string, url: string): string => `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;

// A desktop browser may have navigator.share too, but there the copy button beside it does the job.
export const hasShareSheet = (): boolean => typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;

export function PostOnX({ text, url, className }: { text: string; url: string; className: string }) {
  return (
    <a href={xPostLink(text, url)} target="_blank" rel="noopener noreferrer" className={className}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-3.5 fill-current">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
      Post on X
    </a>
  );
}

/** The phone's share sheet with `text` and `url`; nothing on a device without one. */
export function ShareSheet({ text, url, className }: { text: string; url: string; className: string }) {
  if (!hasShareSheet()) return null;
  // Closing the sheet without sharing rejects; nothing needs saying then.
  return (
    <button type="button" className={className} onClick={() => void navigator.share({ text, url }).catch(() => {})}>
      <Share2 className="size-3.5" /> Share
    </button>
  );
}

export function PostOnBluesky({ text, url, className }: { text: string; url: string; className: string }) {
  return (
    <a href={`https://bsky.app/intent/compose?text=${encodeURIComponent(`${text} ${url}`)}`} target="_blank" rel="noopener noreferrer" aria-label="Post on Bluesky" title="Post on Bluesky" className={className}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-current">
        <path d="M12 10.8C10.9 8.7 8 4.7 5.2 2.8 2.6.9 1.6 1.3.9 1.6.1 1.9 0 3.1 0 3.8c0 .7.4 5.6.6 6.5.8 2.7 3.7 3.7 6.4 3.4-3.9.6-7.4 2-2.8 7.1 5 5.2 6.9-1.1 7.8-4.3.9 3.2 2 9.3 7.7 4.3 4.3-4.3 1.2-6.5-2.7-7.1 2.7.3 5.6-.6 6.4-3.4.2-.8.6-5.8.6-6.5 0-.7-.1-1.9-.9-2.2-.7-.3-1.7-.6-4.3.2C16 4.7 13.1 8.7 12 10.8z" />
      </svg>
    </a>
  );
}

/** The picture at `url` as a file. Read here rather than linked to: the npx and self-hosted builds load it from another site, where a download link only opens it. */
async function pictureFile(url: string, name: string): Promise<File> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(String(response.status));
  return new File([await response.blob()], name, { type: "image/png" });
}

export async function savePicture(url: string, name: string): Promise<void> {
  const address = URL.createObjectURL(await pictureFile(url, name));
  const link = Object.assign(document.createElement("a"), { href: address, download: name });
  link.click();
  URL.revokeObjectURL(address);
}

/** The phone's share sheet with the picture itself, or with `text` alone where the browser can't share files. */
export async function sharePicture(url: string, name: string, text: string): Promise<void> {
  const files = [await pictureFile(url, name)];
  try {
    await navigator.share(navigator.canShare?.({ files }) ? { files, text } : { text });
  } catch (error) {
    // Closing the sheet without sharing rejects; nothing needs saying then.
    if (!(error instanceof DOMException && error.name === "AbortError")) throw error;
  }
}
