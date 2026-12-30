import Link from "next/link";
import { ArrowRight } from "lucide-react";
import ToolArt from "@/components/ui/ToolArt";
import { tools } from "@/lib/tools";

/** Tool cards shared by the home page and both tool lists; the first three are the main tools. */
export default function ToolCards({ heading: Heading, account = false }: { heading: "h2" | "h3"; account?: boolean }) {
  return <>
    <div className="home-featured">{tools.slice(0, 3).map((tool) => <Link key={tool.id} href={account ? tool.accountHref : tool.guestHref} data-tool={tool.id}>
      <span><Heading>{tool.name}</Heading><p>{tool.summary}</p></span>
      <span className="go" aria-hidden="true"><ArrowRight size={20} /></span>
      <ToolArt tool={tool.id} width={208} />
    </Link>)}</div>
    <div className="home-more">{tools.slice(3).map((tool) => <Link key={tool.id} href={account ? tool.accountHref : tool.guestHref} data-tool={tool.id}>
      <ToolArt tool={tool.id} width={84} />
      <span className="go" aria-hidden="true"><ArrowRight size={18} /></span>
      <span><Heading>{tool.name}</Heading><p>{tool.summary}</p></span>
    </Link>)}</div>
  </>;
}
