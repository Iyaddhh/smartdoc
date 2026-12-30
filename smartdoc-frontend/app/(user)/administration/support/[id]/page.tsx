import SupportDetail from "@/components/support/SupportDetail";

export const metadata = { title: "Tiket bantuan" };
export default async function Page({params}:{params:Promise<{id:string}>}) { const {id}=await params;return <SupportDetail key={id} id={id} admin/>; }
