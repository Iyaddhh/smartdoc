import ToolCards from "@/components/home/ToolCards";
import PageBody from "@/components/ui/PageBody";
import PageHeading from "@/components/ui/PageHeading";

export default function ToolList() {
  return <>
    <PageHeading title="Alat dokumen" />
    <PageBody><ToolCards heading="h2" account /></PageBody>
  </>;
}
