import { Share2 } from "lucide-react";
import { lazy, Suspense } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

// The networks' logos load when the pointer or the keyboard reaches the button; a phone, which has its own share sheet, never loads them.
const loadNetworks = () => import("./share-networks");
const ShareNetworks = lazy(loadNetworks);

// A desktop browser may have navigator.share too, but its sheet lists few of these networks.
export const hasShareSheet = (): boolean => typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;

/** Shares `text` and `url`: the phone's own share sheet, or a menu of networks where there is none. */
export function ShareButton({ text, url, className, label = "Share" }: { text: string; url: string; className: string; label?: string }) {
  const face = <><Share2 className="size-3.5" /> {label}</>;
  if (hasShareSheet()) {
    // Closing the sheet without sharing rejects; nothing needs saying then.
    return <button type="button" className={className} onClick={() => void navigator.share({ text, url }).catch(() => {})}>{face}</button>;
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={className} onPointerEnter={() => void loadNetworks()} onFocus={() => void loadNetworks()}>{face}</DropdownMenuTrigger>
      <DropdownMenuContent className="w-44">
        <Suspense fallback={<div className="h-48" />}><ShareNetworks text={text} url={url} /></Suspense>
      </DropdownMenuContent>
    </DropdownMenu>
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
