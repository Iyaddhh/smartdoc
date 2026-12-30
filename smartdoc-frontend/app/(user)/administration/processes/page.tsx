import AdminProcesses from "@/components/admin/AdminProcesses";

export const metadata = { title: "Proses" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { status, period } = await searchParams;
  return <AdminProcesses initialStatus={typeof status === "string" ? status : undefined} initialPeriod={typeof period === "string" ? period : undefined} />;
}
