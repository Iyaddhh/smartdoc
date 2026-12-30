import Link from "next/link";
import PublicShell from "@/components/layout/PublicShell";
import AccountInvite from "@/components/home/AccountInvite";
import HeroScene from "@/components/home/HeroScene";
import FileSheet from "@/components/ui/FileSheet";
import ToolCards from "@/components/home/ToolCards";

/** The visitor picks a tool first; the file is chosen on the tool page. */
export default function HomePage() {
  return <PublicShell sky>
    <section className="home-top"><HeroScene /><div className="wrap home-hero">
      <div>
        <h1>Pilih alatnya,<br /> bereskan dokumennya.</h1>
        <p>Tanpa daftar, tanpa pasang aplikasi. Mulai dari sini.</p>
        <Link href="/semua-alat" className="btn btn--lg">Lihat semua alat</Link>
      </div>
      <div className="home-fan" aria-hidden="true">{["xlsx", "docx", "pdf", "pptx", "jpg"].map((type) => <FileSheet key={type} name={type} width={type === "pdf" ? 168 : 138} />)}</div>
    </div></section>
    <section className="home-tools" aria-labelledby="alat-judul"><div className="wrap">
      <h2 id="alat-judul" className="home-tools__title">Mau mengerjakan apa?</h2>
      <ToolCards heading="h3" />
      <AccountInvite />
    </div></section>
  </PublicShell>;
}
