"use client";
import { useCallback, useState } from "react";
import Link from "next/link";
import { Activity, LifeBuoy, TriangleAlert, type LucideIcon } from "lucide-react";
import { Status, statusLabels } from "@/components/support/shared";
import { getAdminAnalytics } from "@/lib/api/admin";
import type { SupportStatus } from "@/lib/api/support";
import { toolName } from "@/lib/tools";
import ActivityChart from "./ActivityChart";
import { AdminPage, useAdminResource } from "./shared";

const number = (value: number) => value.toLocaleString("id-ID");

/** What needs an administrator now. The colour only appears when there is something to handle. */
function Attention({ icon: Icon, tone = "", value, label, href, action }: { icon: LucideIcon; tone?: "" | "warn" | "bad"; value: number; label: string; href?: string; action: string }) {
  return <section className="panel attention"><span className={`attention__icon${value && tone ? ` is-${tone}` : ""}`}><Icon size={22} aria-hidden="true" /></span>
    <div><p className="overview__value">{number(value)}</p><p className="muted">{label}</p>{href && <Link className="link" href={href}>{action}</Link>}</div></section>;
}

export default function AdminOverview() {
  const [days, setDays] = useState(30);
  const [channel, setChannel] = useState("all");
  const loader = useCallback(() => getAdminAnalytics(days, channel), [days, channel]);
  const resource = useAdminResource(loader);
  const { data } = resource;
  const finished = data ? data.totals.process_succeeded + data.totals.process_failed : 0;
  const rate = data && finished ? Math.floor(data.totals.process_succeeded / finished * 100) : null;
  const usage = data ? data.tools.filter((tool) => tool.total > 0).sort((first, second) => second.total - first.total) : [];
  return <AdminPage title="Dashboard" bare resource={resource} actions={<>
    <select className="input input--pill" aria-label="Periode" value={days} onChange={(event) => setDays(Number(event.target.value))}>{[7, 30, 90].map((value) => <option key={value} value={value}>{value} hari</option>)}</select>
    <select className="input input--pill" aria-label="Jenis pengguna" value={channel} onChange={(event) => setChannel(event.target.value)}><option value="all">Semua</option><option value="workspace">Akun</option><option value="guest">Tamu</option></select>
  </>}>{data && <div className="overview">
    <div className="overview__row overview__row--three">
      <Attention icon={LifeBuoy} tone="warn" value={data.current.tickets.todo || 0} label="tiket belum dikerjakan" href="/administration/support?status=todo" action="Buka tiket" />
      <Attention icon={TriangleAlert} tone="bad" value={data.totals.process_failed} label={`proses gagal dalam ${days} hari`} href={channel === "guest" ? undefined : `/administration/processes?status=failed&period=${days === 7 ? "7d" : "all"}`} action="Lihat yang gagal" />
      <Attention icon={Activity} value={data.current.active_jobs} label="proses sedang berjalan" href="/administration/processes" action="Pantau proses" />
    </div>
    <div className="overview__row overview__row--wide">
      <section className="panel" aria-labelledby="chart-title">
        <div className="row row--between"><h2 id="chart-title">Proses per hari</h2><div className="chart-legend"><span><i />Berhasil</span><span><i className="is-failed" />Gagal</span></div></div>
        <ActivityChart key={`${days}:${channel}`} data={data} />
      </section>
      <div className="overview__side">
        <section className="panel" aria-labelledby="rate-title"><h2 id="rate-title">Tingkat berhasil</h2>
          {rate === null ? <p className="muted">Belum ada proses yang selesai.</p> : <><p className="overview__value">{rate}%</p><div className="meter" aria-hidden="true"><i style={{ width: `${rate}%` }} /></div><p className="muted">{number(data.totals.process_succeeded)} berhasil, {number(data.totals.process_failed)} gagal</p></>}</section>
        <section className="panel" aria-labelledby="users-title"><h2 id="users-title">Pengguna</h2><p className="overview__value">{number(data.current.users)}</p><p className="muted">{number(data.totals.registrations)} pendaftar baru dalam {days} hari</p></section>
      </div>
    </div>
    <div className="overview__row overview__row--wide">
      <section className="panel" aria-labelledby="tools-title"><h2 id="tools-title">Alat paling banyak dipakai</h2>
        {usage.length ? <ol className="ranking">{usage.map((tool) => <li key={tool.feature}><span>{toolName(tool.feature)}{tool.failed > 0 && <small>{number(tool.failed)} gagal</small>}</span><i aria-hidden="true"><b style={{ width: `${tool.total / usage[0].total * 100}%` }} /></i><strong className="num">{number(tool.total)}</strong></li>)}</ol>
          : <p className="muted">Belum ada proses pada periode ini.</p>}</section>
      <section className="panel" aria-labelledby="tickets-title"><h2 id="tickets-title">Tiket bantuan</h2>
        <dl className="kv">{(Object.keys(statusLabels) as SupportStatus[]).map((status) => <div key={status}><dt><Status value={status} /></dt><dd className="num">{number(data.current.tickets[status] || 0)}</dd></div>)}</dl>
        <p className="muted small">{number(data.totals.tickets_created)} tiket baru dan {number(data.totals.ticket_completed)} selesai dalam {days} hari</p></section>
    </div>
  </div>}</AdminPage>;
}
