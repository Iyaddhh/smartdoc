"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { showFailure } from "@/components/Result";
import { useAuth } from "@/lib/AuthContext";

/** Shared by the navigation and the settings page. */
export function useLogout() {
  const { logout } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function run() {
    if (busy) return;
    setBusy(true);
    const done = await logout();
    setBusy(false);
    if (done) router.replace("/");
    else showFailure("Sesi Anda masih aktif. Periksa koneksi, lalu coba lagi.", "Belum berhasil keluar");
  }
  return { run, busy };
}
