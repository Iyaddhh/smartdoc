"use client";
import { useCallback, useState } from "react";
import { Status, statusLabels } from "@/components/support/shared";
import { getAdminAnalytics } from "@/lib/api/admin";
import type { SupportStatus } from "@/lib/api/support";
import { dateTime } from "@/lib/format";
import { toolName } from "@/lib/tools";
import ActivityChart from "./ActivityChart";
import { AdminPage, useAdminResource } from "./shared";

export default function AdminOverview() {
  const [days, setDays] = useState(30);
  const [channel, setChannel] = useState("all");
  const loader = useCallback(() => getAdminAnalytics(days, channel), [days, channel]);
  const resource = useAdminResource(loader);
  const { data } = resource;
  const numbers: [number, string][] = data ? [
    [data.current.users, "pengguna"], [data.current.active_jobs, "proses aktif"], [data.totals.process_total, "proses"], [data.totals.process_succeeded, "berhasil"], [data.totals.process_failed, "gagal"],
    [data.totals.registrations, "pendaftar baru"], [data.totals.tickets_created, "tiket baru"], [data.totals.ticket_completed, "tiket selesai"],
  ] : [];
  return <AdminPage title="Dashboard" resource={resource} actions={<>
    <select className="input input--pill" aria-label="Periode" value={days} onChange={(event) => setDays(Number(event.target.value))}>{[7, 30, 90].map((value) => <option key={value} value={value}>{value} hari</option>)}</select>
    <select className="input input--pill" aria-label="Jenis pengguna" value={channel} onChange={(event) => setChannel(event.target.value)}><option value="all">Semua</option><option value="workspace">Akun</option><option value="guest">Tamu</option></select>
  </>}>{data && <div className="stack stack--lg">
    <dl className="numbers">{numbers.map(([value, label]) => <div key={label}><dt>{label}</dt><dd className="num">{value.toLocaleString("id-ID")}</dd></div>)}</dl>
    <section aria-labelledby="chart-title"><h2 id="chart-title">Proses per hari</h2><ActivityChart data={data} /></section>
    <div className="admin-split">
      <section aria-labelledby="tools-title"><h2 id="tools-title">Per alat</h2><table className="table"><thead><tr><th>Alat</th><th className="right">Proses</th><th className="right">Berhasil</th><th className="right">Gagal</th></tr></thead>
        <tbody>{data.tools.map((tool) => <tr key={tool.feature}><td>{toolName(tool.feature)}</td><td className="right">{tool.total}</td><td className="right">{tool.done}</td><td className="right">{tool.failed}</td></tr>)}</tbody></table>
        {!data.tools.length && <p className="muted">Belum ada proses pada periode ini.</p>}</section>
      <section aria-labelledby="tickets-title"><h2 id="tickets-title">Tiket saat ini</h2><dl className="kv">{(Object.keys(statusLabels) as SupportStatus[]).map((status) => <div key={status}><dt><Status value={status} /></dt><dd className="num">{data.current.tickets[status] || 0}</dd></div>)}</dl></section>
    </div>
    <p className="hint">Diperiksa {dateTime(data.checked_at)}. Pengguna dan proses berjalan adalah angka saat ini; angka lain mengikuti periode (UTC). Pendaftaran dan tiket tidak dipengaruhi pilihan jenis pengguna. Pencatatan tamu {data.coverage.guest_since ? `dimulai ${dateTime(data.coverage.guest_since)}` : "belum ada"} dan bisa tidak lengkap.</p>
  </div>}</AdminPage>;
}
