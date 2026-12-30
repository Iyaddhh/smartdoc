"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";

/** Shared by the navigation and the settings page. */
export function useLogout() {
  const { logout } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run() {
    if (busy) return;
    setBusy(true); setError("");
    const done = await logout();
    setBusy(false);
    if (done) router.replace("/");
    else setError("Belum berhasil keluar. Coba lagi.");
  }
  return { run, busy, error };
}
