"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import PageBody from "@/components/ui/PageBody";
import PageHeading from "@/components/ui/PageHeading";
import StatePanel from "@/components/ui/StatePanel";
import { RowsSkeleton } from "@/components/history/HistoryParts";
import type { ApiResponse } from "@/lib/api/types";

export const sizeLabel = (bytes: number) => bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${(bytes / 1024 ** 2).toFixed(1)} MB`;

export function useAdminResource<T>(loader: () => Promise<ApiResponse<T>>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const response = await loader();
      if (!active) return;
      if (response.success && response.data) { setData(response.data); setError(""); }
      else { setData(null); setError(response.message || "Data belum bisa dimuat."); }
      setLoading(false);
    }
    void load(); return () => { active = false; };
  }, [loader, revision]);
  return { data, error, loading, refresh };
}

/** Heading, refresh and the loading/failed states that every administration page shares. */
export function AdminPage({ title, description, actions, resource, bare = false, children }: {
  title: string; description?: string; actions?: ReactNode; resource: { data: unknown; error: string; loading: boolean; refresh: () => void }; bare?: boolean; children: ReactNode;
}) {
  const { data, error, loading, refresh } = resource;
  return <>
    <PageHeading title={title} description={description} actions={<>{actions}<button type="button" className="icon-btn" aria-label="Perbarui data" title="Perbarui" disabled={loading} onClick={refresh}><RefreshCw size={19} aria-hidden="true" /></button></>} />
    <PageBody bare={bare && !error && Boolean(data)}>{error ? <StatePanel kind="failed" title="Data belum bisa dimuat" role="alert" actions={<button type="button" className="btn" disabled={loading} onClick={refresh}>Muat ulang</button>}><p>{error}</p></StatePanel>
      : !data ? <RowsSkeleton rows={5} /> : <div aria-busy={loading}>{children}</div>}</PageBody>
  </>;
}
