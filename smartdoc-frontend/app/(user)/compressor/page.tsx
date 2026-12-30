import CompressTool from "@/components/tools/CompressTool";
import { readSourceParam } from "@/lib/result-chain";

export const metadata = { title: "Kompresi" };

/** ?source= continues an earlier result of the same account (FR-11). */
export default async function Page({ searchParams }: { searchParams: Promise<{ source?: string | string[] }> }) {
  const source = readSourceParam((await searchParams).source);
  return <CompressTool key={source ?? "upload"} guest={false} initialSourceId={source} />;
}
