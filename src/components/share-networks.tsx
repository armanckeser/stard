import {
  BlueskyIcon, LinkedinIcon, TelegramIcon, ThreadsIcon, WhatsappIcon, XIcon,
  buildBlueskyShareUrl, buildLinkedinShareUrl, buildTelegramShareUrl, buildThreadsShareUrl, buildWhatsappShareUrl, buildXShareUrl,
} from "react-share";
import { DropdownMenuLinkItem } from "@/components/ui/dropdown-menu";

// A new network is one more line here. LinkedIn takes a link and no words: it shows the page's own title and picture.
const NETWORKS = [
  { name: "X", Icon: XIcon, link: (text: string, url: string) => buildXShareUrl(url, { text }) },
  { name: "Bluesky", Icon: BlueskyIcon, link: (text: string, url: string) => buildBlueskyShareUrl(url, { text }) },
  { name: "Threads", Icon: ThreadsIcon, link: (text: string, url: string) => buildThreadsShareUrl(url, { text }) },
  { name: "LinkedIn", Icon: LinkedinIcon, link: (_text: string, url: string) => buildLinkedinShareUrl(url) },
  { name: "WhatsApp", Icon: WhatsappIcon, link: (text: string, url: string) => buildWhatsappShareUrl(url, { message: text }) },
  { name: "Telegram", Icon: TelegramIcon, link: (text: string, url: string) => buildTelegramShareUrl(url, { text }) },
];

/** The share menu's items: one link per network, each opening its post box filled in. */
export default function ShareNetworks({ text, url }: { text: string; url: string }) {
  return NETWORKS.map(({ name, Icon, link }) => (
    <DropdownMenuLinkItem key={name} href={link(text, url)} target="_blank" rel="noopener noreferrer">
      <Icon aria-hidden="true" className="size-5" /> {name}
    </DropdownMenuLinkItem>
  ));
}
