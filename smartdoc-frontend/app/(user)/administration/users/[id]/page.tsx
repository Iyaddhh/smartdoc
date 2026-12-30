import AdminUserDetail from "@/components/admin/AdminUserDetail";

export const metadata = { title: "Detail pengguna" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminUserDetail key={id} id={id} />;
}
