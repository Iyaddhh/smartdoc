import PagesTool from "@/components/tools/PagesTool";
import { readSourceParam } from "@/lib/result-chain";

export const metadata = { title: "Atur halaman" };

/** ?source= continues an earlier result of the same account (FR-11). */
export default async function Page({ searchParams }: { searchParams: Promise<{ source?: string | string[] }> }) {
  const source = readSourceParam((await searchParams).source);
  return <PagesTool key={source ?? "upload"} tool="organizer" guest={false} initialSourceId={source} />;
}
