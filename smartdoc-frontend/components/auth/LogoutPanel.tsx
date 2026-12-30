"use client";
import { useLogout } from "@/hooks/useLogout";

export default function LogoutPanel() {
  const { run, busy } = useLogout();
  return <section className="panel stack" aria-labelledby="logout-title">
    <h2 id="logout-title">Keluar</h2>
    <p className="muted">Keluar dari akun ini. Riwayat Anda tidak terhapus.</p>
    <button type="button" className="btn btn--soft" disabled={busy} onClick={() => void run()}>{busy ? "Mengakhiri sesi…" : "Keluar dari akun"}</button>
  </section>;
}
