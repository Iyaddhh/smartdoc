"use client";
import { useCallback, useEffect, useState } from "react";
import Pagination from "@/components/ui/Pagination";
import StatePanel from "@/components/ui/StatePanel";
import { listAdminProcesses } from "@/lib/api/admin";
import { dateTime } from "@/lib/format";
import { toolName, tools } from "@/lib/tools";
import { AdminPage, useAdminResource } from "./shared";

const statuses: Record<string, [string, string]> = { pending: ["Menunggu", ""], processing: ["Diproses", " badge--blue"], done: ["Selesai", " badge--green"], failed: ["Gagal", " badge--red"] };
const duration = (seconds: number | null) => seconds === null ? "-" : seconds < 60 ? `${Math.round(seconds)} dtk` : `${Math.floor(seconds / 60)} mnt ${Math.round(seconds % 60)} dtk`;

type Period = "24h" | "7d" | "all";

/** The dashboard links here with a status and period; unknown values fall back to the running processes. */
export default function AdminProcesses({ initialStatus, initialPeriod }: { initialStatus?: string; initialPeriod?: string }) {
  const [feature, setFeature] = useState("");
  const [status, setStatus] = useState(initialStatus && initialStatus in statuses ? initialStatus : "active");
  const [period, setPeriod] = useState<Period>(initialPeriod === "7d" || initialPeriod === "all" ? initialPeriod : "24h");
  const [page, setPage] = useState(1);
  const activeOnly = ["active", "pending", "processing"].includes(status);
  const loader = useCallback(() => listAdminProcesses(feature, status, page, period), [feature, status, page, period]);
  const resource = useAdminResource(loader);
  const { data, loading, refresh } = resource;
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === "visible") refresh(); }, 15000);
    return () => clearInterval(timer);
  }, [refresh]);
  const change = (action: () => void) => { action(); setPage(1); };
  return <AdminPage title="Proses" description="Nama dan isi berkas pengguna tidak ditampilkan. Diperbarui tiap 15 detik." resource={resource}>
    <div className="filters filters--fields">
      <label className="field">Alat<select className="input" value={feature} onChange={(event) => change(() => setFeature(event.target.value))}><option value="">Semua alat</option>{tools.map((tool) => <option key={tool.id} value={tool.id}>{tool.name}</option>)}</select></label>
      <label className="field">Status<select className="input" value={status} onChange={(event) => change(() => setStatus(event.target.value))}><option value="active">Sedang berjalan</option><option value="">Semua status</option>{Object.entries(statuses).map(([value, [label]]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="field">Periode<select className="input" value={period} disabled={activeOnly} onChange={(event) => change(() => setPeriod(event.target.value as typeof period))}><option value="24h">24 jam terakhir</option><option value="7d">7 hari terakhir</option><option value="all">Seluruh riwayat</option></select></label>
    </div>
    {data && !data.items.length ? <StatePanel kind="empty" title={activeOnly ? "Tidak ada proses berjalan" : "Tidak ada proses"} actions={activeOnly && <button type="button" className="btn btn--soft" onClick={() => change(() => setStatus(""))}>Lihat semua status</button>}><p>{activeOnly ? "Proses yang selesai atau gagal ada di status lain." : "Coba periode atau filter lain."}</p></StatePanel> : <>
      <table className="table table--cards"><thead><tr><th>Alat</th><th>Status</th><th className="right">Progres</th><th>Dibuat</th><th className="right">Durasi</th><th>ID proses</th></tr></thead>
        <tbody>{data?.items.map((item) => { const [label, tone] = statuses[item.status] ?? ["Tidak diketahui", ""]; return <tr key={item.id}>
          <td className="cell-main"><strong>{toolName(item.feature)}</strong></td><td><span className={`badge${tone}`}>{label}</span></td>
          <td className="right" data-label="Progres">{item.status === "processing" ? `${item.progress}%` : "-"}</td><td data-label="Dibuat">{dateTime(item.created_at)}</td><td className="right" data-label="Durasi">{duration(item.duration_seconds)}</td>
          <td data-label="ID" className="muted" title={item.id}><code>{item.id.slice(0, 8)}</code></td></tr>; })}</tbody></table>
      {data && <Pagination page={page} totalItems={data.total} pageSize={data.page_size} noun="proses" loading={loading} onPageChange={setPage} />}
    </>}
  </AdminPage>;
}
