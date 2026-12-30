"use client";
import Notice from "@/components/ui/Notice";
import { getServiceSettings } from "@/lib/api/admin";
import { AdminPage, useAdminResource } from "./shared";

export default function AdminSettings() {
  const resource = useAdminResource(getServiceSettings);
  const limits = resource.data?.limits;
  const table = (rows: [string, string | number][]) => <dl className="kv">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
  return <AdminPage title="Batas layanan" resource={resource}>{limits && <div className="settings-grid">
    <div className="stack stack--lg">
      <section className="panel"><h2>Pengguna dengan akun</h2>{table([["PDF", `${limits.pdf_mb} MB`], ["Word dan Excel", `${limits.office_mb} MB`], ["PowerPoint untuk kompresi", `${limits.pptx_mb} MB`], ["Gambar", `${limits.image_mb} MB`], ["Total satu proses", `${limits.batch_mb} MB`], ["Riwayat per pengguna", `${limits.history_quota_mb} MB`]])}</section>
      <section className="panel"><h2>Tamu</h2>{table([["PDF", `${limits.guest_pdf_mb} MB`], ["Word dan Excel", `${limits.guest_office_mb} MB`], ["PowerPoint", `${limits.guest_pptx_mb} MB`], ["Gambar", `${limits.guest_image_mb} MB`], ["Total satu proses", `${limits.guest_batch_mb} MB`]])}</section>
    </div>
    <div className="stack stack--lg">
      <Notice title="Hanya bisa dibaca">Batas ini diubah lewat konfigurasi server dan berlaku setelah layanan dimulai ulang.</Notice>
      <section className="panel"><h2>Pemrosesan</h2>{table([["Berkas per proses", limits.max_files], ["Halaman PDF", limits.max_pages], ["Sisi gambar", `${limits.image_edge_px} px`], ["Batas waktu", `${limits.timeout_seconds} detik`], ["Batas permintaan", limits.process_rate]])}</section>
      <section className="panel stack stack--sm"><h2>Privasi dokumen</h2><ul className="notes"><li>Admin tidak bisa melihat isi, nama, atau sandi berkas pengguna.</li><li>Riwayat hanya bisa dibuka pemiliknya.</li><li>Berkas tamu tidak disimpan di riwayat.</li><li>Pemantauan memakai kode kesalahan umum, bukan pesan asli.</li></ul></section>
    </div>
  </div>}</AdminPage>;
}
