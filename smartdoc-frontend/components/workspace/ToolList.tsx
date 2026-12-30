import Link from "next/link";
import PageHeading from "@/components/ui/PageHeading";
import ToolArt from "@/components/ui/ToolArt";
import { tools } from "@/lib/tools";

export default function ToolList() {
  return <>
    <PageHeading title="Alat dokumen" />
    <nav className="tool-cards" aria-label="Alat dokumen">{tools.map((tool) => <Link key={tool.id} href={tool.accountHref}><ToolArt tool={tool.id} /><span><strong>{tool.name}</strong><small>{tool.hint}</small></span></Link>)}</nav>
  </>;
}
