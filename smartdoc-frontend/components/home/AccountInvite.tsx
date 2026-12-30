"use client";

import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";

/** FR-11: honest account benefits, only for visitors without a session. */
export default function AccountInvite() {
  const { user, isLoading } = useAuth();
  if (isLoading || user) return null;
  return <section className="invite" aria-labelledby="invite-title">
    <div>
      <h2 id="invite-title">Pakai akun, hasilnya bisa diunduh ulang</h2>
      <p>Riwayat hasil selama masih berlaku, batas berkas lebih besar, kompres sampai 10 berkas sekaligus, dan preset watermark.</p>
    </div>
    <div className="row"><Link className="btn btn--light" href="/register">Daftar gratis</Link><Link className="btn invite__login" href="/login">Masuk</Link></div>
  </section>;
}
