"use client";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import PageHeading from "@/components/ui/PageHeading";
import { Combine, FileOutput, Minimize2, Scissors, ShieldCheck, RotateCw, ListOrdered } from "lucide-react";

const tools = [
  { href: "/converter", label: "Konversi", icon: FileOutput },
  { href: "/compressor", label: "Kompresi", icon: Minimize2 },
  { href: "/splitter", label: "Pisah halaman", icon: Scissors },
  { href: "/merger", label: "Gabung berkas", icon: Combine },
  { href: "/watermark", label: "Watermark", icon: ShieldCheck },
  { href: "/organizer", label: "Atur halaman PDF", icon: RotateCw },
  { href: "/page-numbers", label: "Nomor halaman", icon: ListOrdered },
];

export default function Dashboard() {
  const { user } = useAuth();
  return <section className="workspace-page"><PageHeading title="Dashboard" description={`Selamat datang${user?.display_name ? ", " + user.display_name : ""}. Pilih tools untuk mengolah dokumen Anda; hasil tersedia sementara di riwayat.`} />
    <div className="workspace-toolbar"><Link className="ui-button ui-button--primary" href="/riwayat-dokumen">Riwayat dokumen</Link></div>
    <section className="workspace-card dashboard-panel" aria-labelledby="workspace-tools-title">
      <div className="section-heading"><h2 id="workspace-tools-title">Tools dokumen</h2><p>Pilih pekerjaan yang ingin dilakukan pada dokumen Anda.</p></div>
      <div className="workspace-tool-links">{tools.map(({ href, label, icon: Icon }) => <Link key={href} href={href}><Icon size={20} strokeWidth={1.75} aria-hidden="true" /><span>{label}</span></Link>)}</div>
    </section>
  </section>;
}
