"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import Logo from "@/components/ui/Logo";
import { useAuth } from "@/lib/AuthContext";
import { getHomePath } from "@/lib/auth-token";

/** Header, content and footer for every page outside the workspace. */
export default function PublicShell({ children, sky = false, action }: { children: ReactNode; sky?: boolean; action?: { href: string; label: string } }) {
  const { user } = useAuth();
  const cta = user ? { href: getHomePath(user.role), label: "Buka akun saya" } : action ?? { href: "/login", label: "Masuk" };
  return <div className={`public${sky ? " public--sky" : ""}`}>
    <header className="public-header"><div className="wrap">
      <Link href="/" className="logo" aria-label="SmartDoc, beranda"><Logo /></Link>
      <nav className="public-nav" aria-label="Navigasi utama">
        <Link href="/#alat" className="only-wide">Semua alat</Link>
        <Link href={cta.href} className="btn btn--light">{cta.label}</Link>
      </nav>
    </div></header>
    <main className="public-main">{children}</main>
    <footer className="public-footer"><div className="wrap">
      <span>© {new Date().getFullYear()} SmartDoc</span>
      <nav aria-label="Tautan bawah"><Link href="/#alat">Semua alat</Link><Link href="/terms">Ketentuan</Link></nav>
    </div></footer>
  </div>;
}
