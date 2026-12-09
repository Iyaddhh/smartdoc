import PdfPageTool from "@/components/tools/PdfPageTool";
import { readSourceParam } from "@/lib/result-chain";

export default async function OrganizerPage({ searchParams }: { searchParams: Promise<{ source?: string | string[] }> }) {
  const source = readSourceParam((await searchParams).source);
  return <PdfPageTool key={source ?? "upload"} tool="organizer" initialSourceId={source} />;
}
