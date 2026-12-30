import SupportList from "@/components/support/SupportList";

export const metadata = { title: "Tiket bantuan" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { status } = await searchParams;
  return <SupportList admin initialStatus={typeof status === "string" ? status : undefined} />;
}
