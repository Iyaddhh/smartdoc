import Link from "next/link";
import { ArrowRight } from "lucide-react";
import ToolArt from "@/components/ui/ToolArt";
import { tools } from "@/lib/tools";

/** Public tool cards shared by the home page and the tool list; the first three are the main tools. */
export default function ToolCards({ heading: Heading }: { heading: "h2" | "h3" }) {
  return <>
    <div className="home-featured">{tools.slice(0, 3).map((tool) => <Link key={tool.id} href={tool.guestHref} data-tool={tool.id}>
      <span><Heading>{tool.name}</Heading><p>{tool.summary}</p></span>
      <span className="go" aria-hidden="true"><ArrowRight size={20} /></span>
      <ToolArt tool={tool.id} width={208} />
    </Link>)}</div>
    <div className="home-more">{tools.slice(3).map((tool) => <Link key={tool.id} href={tool.guestHref} data-tool={tool.id}>
      <ToolArt tool={tool.id} width={84} />
      <span className="go" aria-hidden="true"><ArrowRight size={18} /></span>
      <span><Heading>{tool.name}</Heading><p>{tool.summary}</p></span>
    </Link>)}</div>
  </>;
}
