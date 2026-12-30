"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import Logo from "@/components/ui/Logo";
import Modal from "@/components/ui/Modal";
import SupportCount from "@/components/support/SupportCount";
import { useLogout } from "@/hooks/useLogout";
import { useAuth } from "@/lib/AuthContext";
import { getHomePath } from "@/lib/auth-token";
import { tools } from "@/lib/tools";

const mobileQuery = "(max-width: 768px)";
const subscribeMobile = (listener: () => void) => {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
};
const mobileSnapshot = () => window.matchMedia(mobileQuery).matches;
const desktopSnapshot = () => false;

const userLinks = [
  { href: "/dashboard", label: "Beranda" },
  { href: "/alat", label: "Alat dokumen" },
  { href: "/riwayat-dokumen", label: "Riwayat" },
  { href: "/bantuan", label: "Bantuan", support: true },
  { href: "/pengaturan", label: "Pengaturan" },
];
const adminLinks = [
  { href: "/administration", label: "Dashboard", exact: true },
  { href: "/administration/users", label: "Pengguna" },
  { href: "/administration/processes", label: "Proses" },
  { href: "/administration/health", label: "Kondisi layanan" },
  { href: "/administration/audit", label: "Audit" },
  { href: "/administration/settings", label: "Batas layanan" },
  { href: "/administration/support", label: "Tiket bantuan", support: true },
  { href: "/administration/profile", label: "Profil admin" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const mobile = useSyncExternalStore(subscribeMobile, mobileSnapshot, desktopSnapshot);
  return <SidebarContent key={`${pathname}:${mobile}`} mobile={mobile} pathname={pathname} />;
}

function SidebarContent({ mobile, pathname }: { mobile: boolean; pathname: string }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const logout = useLogout();
  const admin = user?.role === "admin";
  const links: { href: string; label: string; support?: boolean; exact?: boolean }[] = admin ? adminLinks : userLinks;
  const activeTool = admin ? undefined : tools.find((tool) => pathname.startsWith(tool.accountHref));
  const home = user ? getHomePath(user.role) : "/";
  const name = user?.display_name || user?.username || "Pengguna";
  const current = (href: string, exact?: boolean) => pathname === href || (!exact && pathname.startsWith(`${href}/`));

  const sidebar = <aside id="workspace-navigation" className="sidebar" aria-label="Navigasi akun">
    <div className="sidebar__head">
      <Link href={home} className="logo" aria-label="SmartDoc, beranda akun"><Logo /></Link>
      {mobile && <button type="button" className="icon-btn icon-btn--light" aria-label="Tutup menu" data-modal-autofocus onClick={() => setOpen(false)}><X size={22} aria-hidden="true" /></button>}
    </div>
    <nav className="side-nav" aria-label="Navigasi utama">
      {links.map(({ href, label, support, exact }) => <div key={href}>
        <Link href={href} aria-current={current(href, exact) ? "page" : undefined} onClick={() => setOpen(false)}>{label}{support && <SupportCount admin={admin} />}</Link>
        {href === "/alat" && activeTool && <Link href={activeTool.accountHref} className="side-nav__sub" aria-current="page" onClick={() => setOpen(false)}>{activeTool.name}</Link>}
      </div>)}
    </nav>
    <div className="account">
      <span className="avatar" aria-hidden="true">{name[0]?.toUpperCase()}</span>
      <div className="account__text"><strong>{name}</strong><small>{logout.error || user?.email}</small></div>
      <button type="button" className="icon-btn icon-btn--light" title="Keluar" aria-label="Keluar dari akun" disabled={logout.busy} onClick={() => void logout.run()}><LogOut size={18} aria-hidden="true" /></button>
      {logout.error && <span role="alert" className="sr-only">{logout.error}</span>}
    </div>
  </aside>;

  return <>
    <header className="mobile-bar">
      <Link href={home} className="logo" aria-label="SmartDoc, beranda akun"><Logo size={28} /></Link>
      <button type="button" className="icon-btn icon-btn--light" aria-expanded={mobile && open} aria-controls="workspace-navigation" aria-label="Buka menu" onClick={() => setOpen(true)}><Menu size={22} aria-hidden="true" /></button>
    </header>
    {mobile ? <Modal open={open} onClose={() => setOpen(false)} aria-label="Menu navigasi" className="menu-dialog">{sidebar}</Modal> : sidebar}
  </>;
}
