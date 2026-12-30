"use client";
import { CheckCircle2, CircleAlert, TriangleAlert } from "lucide-react";
import Notice from "@/components/ui/Notice";
import { getServiceHealth } from "@/lib/api/admin";
import { dateTime } from "@/lib/format";
import { AdminPage, sizeLabel, useAdminResource } from "./shared";

const levels = { ok: { label: "Normal", tone: "badge--green", icon: <CheckCircle2 size={22} className="tone-ok" aria-hidden="true" /> }, fallback: { label: "Cadangan", tone: "badge--amber", icon: <TriangleAlert size={22} className="tone-warn" aria-hidden="true" /> }, bad: { label: "Perlu diperiksa", tone: "badge--red", icon: <CircleAlert size={22} className="tone-bad" aria-hidden="true" /> } };

export default function AdminHealth() {
  const resource = useAdminResource(getServiceHealth);
  const { data } = resource;
  const storage = data?.storage;
  const checks = data && storage ? [
    { title: "Backend", ready: data.backend, detail: "API merespons." },
    { title: "Database", ready: data.database, detail: data.database ? "Koneksi berhasil." : "Koneksi gagal." },
    { title: "Penyimpanan", ready: storage.available && storage.writable && !storage.low_space, detail: storage.free_bytes === null ? "Penyimpanan tidak bisa diperiksa." : `${sizeLabel(storage.free_bytes)} kosong dari ${sizeLabel(storage.total_bytes || 0)}.${storage.writable ? "" : " Tidak bisa ditulisi."}` },
    { title: "LibreOffice", ready: data.engines.libreoffice, detail: "Untuk mengubah Office ke PDF." },
    { title: "Pembaca PDF", ready: data.engines.pdf_renderer, detail: "Untuk gambar dan pratinjau PDF." },
    { title: "Ghostscript", ready: data.engines.ghostscript, optional: true, detail: data.engines.ghostscript ? "Kompresi PDF tambahan." : "Tidak ditemukan. Kompresi PDF memakai cara cadangan." },
    { title: "pngquant", ready: data.engines.pngquant, optional: true, detail: data.engines.pngquant ? "Kompresi PNG tambahan." : "Tidak ditemukan. Kompresi PNG memakai cara cadangan." },
  ] : [];
  const broken = checks.filter((check) => !check.ready && !check.optional).length;
  return <AdminPage title="Kondisi layanan" resource={resource}>{data && <div className="stack">
    <Notice tone={broken ? "bad" : "ok"} title={broken ? `${broken} bagian perlu diperiksa` : "Layanan berjalan normal"}>Diperiksa {dateTime(data.checked_at)}.</Notice>
    <ul className="list">{checks.map((check) => { const level = levels[check.ready ? "ok" : check.optional ? "fallback" : "bad"]; return <li key={check.title}>{level.icon}<div className="file__text"><strong>{check.title}</strong><small>{check.detail}</small></div><span className={`badge ${level.tone}`}>{level.label}</span></li>; })}</ul>
    <p className="hint">Pemeriksaan ini memastikan komponennya ada, bukan menguji setiap format dokumen.</p>
  </div>}</AdminPage>;
}
