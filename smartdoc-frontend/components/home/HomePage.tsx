import Link from "next/link";
import PublicShell from "@/components/layout/PublicShell";
import AccountInvite from "@/components/home/AccountInvite";
import FileSheet from "@/components/ui/FileSheet";
import ToolArt from "@/components/ui/ToolArt";
import { tools } from "@/lib/tools";

const featured = tools.slice(0, 3);
const others = tools.slice(3);

/** The visitor picks a tool first; the file is chosen on the tool page. */
export default function HomePage() {
  return <PublicShell sky>
    <section className="wrap home-hero">
      <div>
        <h1><span className="thin">Pilih alatnya,</span> bereskan dokumennya.</h1>
        <p>Ubah format, perkecil, gabung, atau pisah berkas langsung dari browser. Bisa dipakai tanpa akun.</p>
        <Link href="#alat" className="btn btn--lg">Lihat semua alat</Link>
      </div>
      <div className="home-fan" aria-hidden="true">{["xlsx", "docx", "pdf", "pptx", "jpg"].map((type) => <FileSheet key={type} name={type} width={type === "pdf" ? 168 : 138} />)}</div>
    </section>
    <section className="home-tools" id="alat" aria-labelledby="alat-judul"><div className="wrap">
      <h2 id="alat-judul"><span className="thin">Mau</span> mengerjakan apa?</h2>
      <div className="home-featured">{featured.map((tool) => <Link key={tool.id} href={tool.guestHref} data-tool={tool.id}>
        <ToolArt tool={tool.id} width={108} /><h3>{tool.name}</h3><p>{tool.summary}</p>
      </Link>)}</div>
      <div className="home-more">{others.map((tool) => <Link key={tool.id} href={tool.guestHref}>
        <ToolArt tool={tool.id} width={62} /><span><strong>{tool.name}</strong><small>{tool.summary}</small></span>
      </Link>)}</div>
      <AccountInvite />
    </div></section>
  </PublicShell>;
}
