"use client";
import { useCallback,useId,useState } from "react";
import Link from "next/link";
import { getAdminAnalytics } from "@/lib/api/admin";
import type { AdminAnalytics } from "@/lib/api/admin-types";
import { AdminHeading,ErrorMessage,dateTime,toolLabels,useAdminResource } from "./shared";
import styles from "./analytics.module.css";
import {Status} from "@/components/support/shared";
import type {SupportStatus} from "@/lib/api/support";
const labels:Record<string,string>={...toolLabels,organizer:"Atur halaman",page_numbers:"Nomor halaman",other:"Lainnya"};
const ticketLabels:Record<string,string>={todo:"To Do",in_progress:"In Progress",in_review:"In Review",done:"Done",force_closed:"Ditutup paksa"};
function ActivityChart({data}:{data:AdminAnalytics}) {
  const id=useId(),rows=data.series;
  const max=Math.max(1,...rows.map(row=>row.process_total));
  const points=(field:"process_total"|"process_succeeded"|"process_failed")=>rows.map((row,index)=>`${48+index*728/Math.max(1,rows.length-1)},${184-row[field]*160/max}`).join(" ");
  return <>
    <div className={styles.legend}><span className={styles.total}>Total proses</span><span className={styles.success}>Berhasil</span><span className={styles.failed}>Gagal</span></div>
    {!data.totals.process_total?<p className={styles.empty}>Belum ada aktivitas tools pada periode dan channel ini.</p>:<div className={styles.chartViewport} role="region" aria-label="Grafik aktivitas tools, dapat digeser horizontal" tabIndex={0}><svg className={styles.chart} viewBox="0 0 800 226" role="img" aria-labelledby={id}>
      <title id={id}>Jumlah proses tools per tanggal UTC. Rincian tersedia pada tabel angka.</title>
      <line x1="48" x2="776" y1="184" y2="184" className={styles.axis}/><line x1="48" x2="776" y1="24" y2="24" className={styles.axis}/>
      <text x="36" y="28" textAnchor="end">{max}</text><text x="36" y="188" textAnchor="end">0</text>
      <polyline points={points("process_total")} className={styles.totalLine}/><polyline points={points("process_succeeded")} className={styles.successLine}/><polyline points={points("process_failed")} className={styles.failedLine}/>
      {[0,Math.floor((rows.length-1)/2),rows.length-1].map((index,i)=><text key={index} x={48+index*728/Math.max(1,rows.length-1)} y="212" textAnchor={i===0?"start":i===2?"end":"middle"}>{rows[index].date}</text>)}
    </svg></div>}
    <details><summary>Tampilkan angka per hari</summary><div className="workspace-table-wrap"><table className="workspace-table workspace-table--fit"><thead><tr><th>Tanggal UTC</th><th>Proses</th><th>Berhasil</th><th>Gagal</th></tr></thead><tbody>{rows.map(row=><tr key={row.date}><td>{row.date}</td><td>{row.process_total}</td><td>{row.process_succeeded}</td><td>{row.process_failed}</td></tr>)}</tbody></table></div></details>
  </>;
}
export default function AdminOverview() {
  const [days,setDays]=useState(30),[channel,setChannel]=useState("all");
  const loader=useCallback(()=>getAdminAnalytics(days,channel),[days,channel]);
  const {data,error,loading,refresh}=useAdminResource(loader);
  return <section className="workspace-page">
    <AdminHeading title="Dashboard admin" description="Analitik penggunaan dan kondisi layanan SmartDoc." refresh={refresh} loading={loading}/>
    <div className="workspace-toolbar"><label>Periode<select name="analytics-period" value={days} onChange={event=>setDays(Number(event.target.value))}>{[7,30,90].map(value=><option key={value} value={value}>{value} hari terakhir</option>)}</select></label><label>Channel<select name="analytics-channel" value={channel} onChange={event=>setChannel(event.target.value)}><option value="all">Semua channel</option><option value="workspace">Workspace</option><option value="guest">Guest</option></select></label></div>
    <ErrorMessage message={error}/>
    {loading&&<p role="status">Memuat analitik...</p>}
    {data&&!loading&&!error&&<>
      <section aria-label="Kondisi layanan saat ini" className={styles.current}>{[[data.current.users,"Akun saat ini"],[data.current.active_jobs,"Proses workspace aktif"]].map(([value,label])=><article className="workspace-card" key={label}><h2>{value}</h2><p>{label}</p></article>)}</section>
      <section className="workspace-card dashboard-panel"><div className="section-heading"><h2>Ringkasan periode</h2><p>{data.period.from} sampai {data.period.to} (UTC). Penghapusan berkas tidak mengurangi statistik penggunaan.</p></div><div className={styles.period}>{[[data.totals.process_total,"Total proses"],[data.totals.process_succeeded,"Proses berhasil"],[data.totals.process_failed,"Proses gagal"],[data.totals.registrations,"Pendaftaran User"],[data.totals.tickets_created,"Tiket dibuat"],[data.totals.ticket_completed,"Penyelesaian tiket"]].map(([value,label])=><div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div></section>
      <section className="workspace-card dashboard-panel"><div className="section-heading"><h2>Aktivitas tools</h2><p>Dikelompokkan menurut tanggal awal proses. Hasil proses yang selesai belakangan memperbarui tanggal awal tersebut.</p></div><ActivityChart data={data}/></section>
      <section className="workspace-card dashboard-panel"><div className="section-heading"><h2>Penggunaan per tool</h2><p>Jumlah percobaan proses dan hasilnya pada periode terpilih.</p></div><div className="workspace-table-wrap"><table className="workspace-table workspace-table--fit"><thead><tr><th>Tool</th><th>Total</th><th>Berhasil</th><th>Gagal</th></tr></thead><tbody>{data.tools.map(tool=><tr key={tool.feature}><td>{labels[tool.feature]||"Lainnya"}</td><td>{tool.total}</td><td>{tool.done}</td><td>{tool.failed}</td></tr>)}</tbody></table></div></section>
      <section className="workspace-card dashboard-panel"><div className="section-heading"><h2>Status tiket saat ini</h2><p>Status terkini, terpisah dari jumlah transisi historis.</p></div><div className={styles.tickets}>{Object.keys(ticketLabels).map(value=><div key={value}><Status value={value as SupportStatus}/><strong>{data.current.tickets[value]||0}</strong></div>)}</div><p className="field-hint">Penutupan paksa pada periode ini: {data.totals.ticket_force_closed}. Penyelesaian tiket menghitung setiap transisi, termasuk setelah dibuka kembali.</p><Link href="/administration/support">Buka bantuan dan feedback</Link></section>
      <div className="admin-quick-links"><Link className="workspace-card" href="/administration/users"><h2>Pengguna</h2><p>Kelola status akun dan sesi.</p></Link><Link className="workspace-card" href="/administration/health"><h2>Kondisi layanan</h2><p>Periksa database, storage, dan engine.</p></Link><Link className="workspace-card" href="/administration/processes"><h2>Pemantauan proses</h2><p>Lihat antrean dan proses yang berjalan.</p></Link></div>
      <p className="field-hint">Diperiksa {dateTime(data.checked_at)}. Riwayat awal workspace dirangkum dari record yang masih tersedia. Pencatatan Guest dimulai {data.coverage.guest_since?dateTime(data.coverage.guest_since):"saat analitik diaktifkan"} dan dapat tidak lengkap saat pencatatan mengalami gangguan. Statistik pendaftaran/tiket berlaku untuk seluruh layanan, terlepas dari filter channel tools.</p>
    </>}
  </section>;
}
