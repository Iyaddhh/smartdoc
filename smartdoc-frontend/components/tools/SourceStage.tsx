import { ArrowRight } from "lucide-react";
import FileSheet from "@/components/ui/FileSheet";
import { formatBytes } from "@/lib/format";

/** Shown instead of a page preview by tools that do not work on separate pages, so the file is uploaded only once. */
export default function SourceStage({ name, size, target }: { name: string; size?: number | null; target?: string }) {
  return <div className="stage stage--center">
    <div className="source-art" aria-hidden="true"><FileSheet name={name} width={112} />{target && <><ArrowRight size={30} /><FileSheet name={target} width={112} /></>}</div>
    <p><strong>{name}</strong>{size ? <><br />{formatBytes(size)}</> : null}</p>
  </div>;
}
