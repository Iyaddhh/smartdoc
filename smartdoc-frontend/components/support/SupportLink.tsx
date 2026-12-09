"use client";
import { useCallback } from "react";
import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { supportHref, unreadSupport } from "@/lib/api/support";
import { useSupportData } from "@/hooks/useSupportData";
import styles from "./support.module.css";

export default function SupportLink({admin,pathname,onNavigate}:{admin:boolean;pathname:string;onNavigate:()=>void}) {
  const loader=useCallback(()=>unreadSupport(admin),[admin]);
  const {data,error}=useSupportData(loader,true);
  const href=supportHref(admin),active=pathname===href||pathname.startsWith(href+"/");
  return <Link href={href} className={`nav-link ${active?"active":""}`} onClick={onNavigate} aria-current={active?"page":undefined}>
    <LifeBuoy size={17} strokeWidth={1.75} />{admin?"Bantuan & Feedback":"Pusat Bantuan"}
    {data && data.count>0 && <span className={styles.badge} aria-label={`${data.count} tiket belum dibaca`}>{data.count>99?"99+":data.count}</span>}
    {error && <span className="sr-only">Jumlah belum dibaca belum dapat dimuat.</span>}
  </Link>;
}
