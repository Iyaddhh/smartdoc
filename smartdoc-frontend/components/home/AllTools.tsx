import PublicShell from "@/components/layout/PublicShell";
import ToolCards from "@/components/home/ToolCards";

/** Public list of the tools on its own page, without the home hero. */
export default function AllTools() {
  return <PublicShell>
    <div className="home-tools all-tools"><div className="wrap">
      <h1 className="home-tools__title">Semua alat</h1>
      <ToolCards heading="h2" />
    </div></div>
  </PublicShell>;
}
