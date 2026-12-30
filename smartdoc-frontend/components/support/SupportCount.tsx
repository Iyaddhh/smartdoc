"use client";
import { useCallback } from "react";
import { unreadSupport } from "@/lib/api/support";
import { useSupportData } from "@/hooks/useSupportData";

export default function SupportCount({ admin }: { admin: boolean }) {
  const loader = useCallback(() => unreadSupport(admin), [admin]);
  const { data, error } = useSupportData(loader, true);
  if (error) return <span className="sr-only">Jumlah tiket belum dibaca belum bisa dimuat.</span>;
  return data && data.count > 0 ? <span className="count" aria-label={`${data.count} tiket belum dibaca`}>{data.count > 99 ? "99+" : data.count}</span> : null;
}
