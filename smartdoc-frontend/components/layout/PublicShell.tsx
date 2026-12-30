"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleUserRound, LayoutGrid, LogIn, UserPlus } from "lucide-react";
import Logo from "@/components/ui/Logo";
import { useAuth } from "@/lib/AuthContext";
import { getHomePath } from "@/lib/auth-token";

/** Header, content and footer for every page outside the workspace. */
export default function PublicShell({ children, sky = false, footer = true, action }: { children: ReactNode; sky?: boolean; footer?: boolean; action?: { href: string; label: string } }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const cta = user ? { href: getHomePath(user.role), label: "Buka akun saya" } : action ?? { href: "/login", label: "Masuk" };
  const CtaIcon = user ? CircleUserRound : cta.href === "/register" ? UserPlus : LogIn;
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return <div className={`public${sky ? " public--sky" : ""}`}>
    <header className={`public-header${scrolled ? " is-scrolled" : ""}`}><div className="wrap">
      <Link href="/" className="logo" aria-label="SmartDoc, beranda"><Logo /></Link>
      <nav className="public-nav" aria-label="Navigasi utama">
        <Link href="/semua-alat" className="nav-pill only-wide" aria-current={pathname === "/semua-alat" ? "page" : undefined}><LayoutGrid size={18} aria-hidden="true" />Semua alat</Link>
        <Link href={cta.href} className="btn"><CtaIcon size={18} aria-hidden="true" />{cta.label}</Link>
      </nav>
    </div></header>
    <main className="public-main">{children}</main>
    {footer && <footer className="public-footer"><div className="wrap">
      <span>© {new Date().getFullYear()} SmartDoc</span>
      <nav aria-label="Tautan bawah"><Link href="/semua-alat">Semua alat</Link><Link href="/terms">Ketentuan</Link></nav>
    </div></footer>}
  </div>;
}
