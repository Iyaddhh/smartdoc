"use client";
import Link from "next/link";
import { History, Layers, Link2, Repeat, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

const benefits = [
  { icon: History, text: "Riwayat untuk mengunduh ulang hasil selama masa berlakunya." },
  { icon: Link2, text: "Lanjutkan hasil ke tool lain tanpa mengunggah ulang." },
  { icon: Layers, text: "Kompres hingga 10 berkas sekaligus, unduh sebagai ZIP." },
  { icon: SlidersHorizontal, text: "Simpan preset watermark yang sering dipakai." },
  { icon: Repeat, text: "Proses di latar belakang dengan status yang bisa dipantau." },
];

/** FR-11: honest account benefits for visitors who are not signed in. Limits are the same as Guest. */
export default function GuestAccountInvite() {
  const { user, isLoading } = useAuth();
  if (isLoading || user) return null;
  return <section className="workspace-card guest-account-invite" aria-labelledby="guest-account-invite-title">
    <h2 id="guest-account-invite-title">Simpan waktu dengan akun SmartDoc</h2>
    <ul>{benefits.map(({ icon: Icon, text }) => <li key={text}><Icon size={18} aria-hidden="true" /><span>{text}</span></li>)}</ul>
    <div className="guest-tool-actions"><Link className="ui-button ui-button--primary" href="/register">Daftar gratis</Link><Link className="ui-button" href="/login">Masuk</Link></div>
  </section>;
}
