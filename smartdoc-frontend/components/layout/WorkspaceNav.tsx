"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, CircleHelp, CircleUserRound, Ellipsis, Gauge, HeartPulse, History, House, LayoutGrid, LifeBuoy, LogOut, ScrollText, SlidersHorizontal, Users, X, type LucideIcon } from "lucide-react";
import Logo, { LogoMark } from "@/components/ui/Logo";
import Modal from "@/components/ui/Modal";
import SupportCount from "@/components/support/SupportCount";
import { useLogout } from "@/hooks/useLogout";
import { useAuth } from "@/lib/AuthContext";
import { tools } from "@/lib/tools";

/** `short` is used where the bar is narrow. `extra` links move into the "Lainnya" sheet on a phone, where the bar only has room for five items. */
interface NavLink { href: string; label: string; short?: string; icon: LucideIcon; exact?: boolean; support?: boolean; extra?: boolean }

const userLinks: NavLink[] = [
  { href: "/dashboard", label: "Beranda", icon: House },
  { href: "/alat", label: "Alat dokumen", short: "Alat", icon: LayoutGrid },
  { href: "/riwayat-dokumen", label: "Riwayat", icon: History },
  { href: "/bantuan", label: "Bantuan", icon: CircleHelp, support: true },
  { href: "/pengaturan", label: "Akun", icon: CircleUserRound },
];
const adminLinks: NavLink[] = [
  { href: "/administration", label: "Dashboard", icon: Gauge, exact: true },
  { href: "/administration/users", label: "Pengguna", icon: Users },
  { href: "/administration/processes", label: "Proses", icon: Activity },
  { href: "/administration/support", label: "Tiket bantuan", short: "Tiket", icon: LifeBuoy, support: true },
  { href: "/administration/health", label: "Kondisi layanan", short: "Layanan", icon: HeartPulse, extra: true },
  { href: "/administration/audit", label: "Audit", icon: ScrollText, extra: true },
  { href: "/administration/settings", label: "Batas layanan", short: "Batas", icon: SlidersHorizontal, extra: true },
  { href: "/administration/profile", label: "Profil admin", short: "Profil", icon: CircleUserRound, extra: true },
];

/** Navigation for accounts and administration: a floating bar beside the page, or below it on a phone. */
export default function WorkspaceNav({ admin }: { admin: boolean }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const logout = useLogout();
  // The sheet belongs to the page it was opened on, so moving to another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const links = admin ? adminLinks : userLinks;
  const extras = links.filter((link) => link.extra);
  const [home, profile] = admin ? ["/administration", "/administration/profile"] : ["/dashboard", "/pengaturan"];
  const onTool = !admin && tools.some((tool) => pathname.startsWith(tool.accountHref));
  const current = ({ href, exact }: NavLink) => pathname === href || (!exact && pathname.startsWith(`${href}/`)) || (href === "/alat" && onTool);
  const name = user?.display_name || user?.username || "Pengguna";
  const homeLabel = admin ? "SmartDoc, dashboard admin" : "SmartDoc, beranda akun";
  return <>
    <header className="public-header is-scrolled app-header"><div className="wrap">
      <Link href={home} className="logo" aria-label={homeLabel}><Logo /></Link>
      <Link href={profile} className="avatar" aria-label={admin ? "Profil admin" : "Akun saya"}>{name[0].toUpperCase()}</Link>
    </div></header>
    <aside className={`rail${admin ? " rail--long" : ""}`} aria-label={admin ? "Navigasi admin" : "Navigasi akun"}>
      <Link href={home} className="rail__logo" aria-label={homeLabel}><LogoMark size={36} /><span className="rail__full">SmartDoc</span></Link>
      <nav aria-label="Navigasi utama">
        {links.map((link) => <Link key={link.href} href={link.href} className={link.extra ? "rail__extra" : undefined} aria-current={current(link) ? "page" : undefined}>
          <link.icon size={21} aria-hidden="true" /><span className="rail__full">{link.label}</span><span className="rail__short">{link.short ?? link.label}</span>{link.support && <SupportCount admin={admin} />}
        </Link>)}
        {extras.length > 0 && <button type="button" className={`rail__more${extras.some(current) ? " is-current" : ""}`} aria-haspopup="dialog" onClick={() => setOpenOn(pathname)}><Ellipsis size={22} aria-hidden="true" /><span>Lainnya</span></button>}
      </nav>
      <Link href={profile} className="rail__me"><span className="avatar" aria-hidden="true">{name[0].toUpperCase()}</span><span className="file__text"><strong>{name}</strong><small>{user?.email}</small></span></Link>
      <button type="button" className="rail__out" disabled={logout.busy} onClick={() => void logout.run()}><LogOut size={20} aria-hidden="true" /><span>Keluar</span></button>
    </aside>
    {extras.length > 0 && <Modal open={openOn === pathname} onClose={() => setOpenOn(null)} aria-label="Menu lainnya" className="modal--sheet">
      <div className="dialog menu-sheet">
        <div className="row row--between"><h2>Menu lainnya</h2><button type="button" className="icon-btn" aria-label="Tutup" onClick={() => setOpenOn(null)}><X size={20} aria-hidden="true" /></button></div>
        {extras.map((link) => <Link key={link.href} href={link.href} aria-current={current(link) ? "page" : undefined} onClick={() => setOpenOn(null)}><link.icon size={20} aria-hidden="true" />{link.label}</Link>)}
        <button type="button" className="tone-bad" disabled={logout.busy} onClick={() => void logout.run()}><LogOut size={20} aria-hidden="true" />Keluar</button>
      </div>
    </Modal>}
  </>;
}
