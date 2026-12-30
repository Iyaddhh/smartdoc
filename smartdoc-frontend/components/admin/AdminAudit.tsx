"use client";
import { useCallback, useState } from "react";
import { CheckCircle2, CircleAlert } from "lucide-react";
import Pagination from "@/components/ui/Pagination";
import StatePanel from "@/components/ui/StatePanel";
import { listAdminAudit } from "@/lib/api/admin";
import type { AuditFilters, AuditState } from "@/lib/api/admin-types";
import { dateTime } from "@/lib/format";
import { AdminPage, useAdminResource } from "./shared";

const empty: AuditFilters = { since: "", until: "", actor_id: "", target_id: "", action: "", outcome: "" };
const actions: Record<string, string> = { "auth.user.login": "Masuk pengguna", "auth.admin.login": "Masuk admin", "admin.access": "Akses administrasi", "account.updated": "Pengaturan akun diperbarui", "sessions.revoked": "Pencabutan sesi" };
const reasons: Record<string, string> = { OK: "Selesai", INVALID_CREDENTIALS: "Email atau password salah", ACCOUNT_UNAVAILABLE: "Akun atau portal tidak tersedia", EMAIL_UNVERIFIED: "Email belum diverifikasi", UNAUTHENTICATED: "Sesi tidak valid", FORBIDDEN: "Akses ditolak", NOT_FOUND: "Akun tidak ditemukan", CONFLICT: "Data berubah bersamaan", STALE_ACCOUNT: "Data akun sudah berubah", ADMIN_PROTECTED: "Akun Admin dilindungi", INVALID_INPUT: "Isian tidak valid", RATE_LIMITED: "Batas percobaan tercapai", INTERNAL_ERROR: "Kesalahan internal", UNAVAILABLE: "Layanan belum tersedia" };
function describe(state: AuditState | null) {
  if (!state) return "kosong";
  return [typeof state.is_active === "boolean" ? `akun ${state.is_active ? "aktif" : "nonaktif"}` : "",
    state.storage_quota_mb !== undefined ? `kuota ${state.storage_quota_mb} MB` : "",
    state.active_sessions !== undefined ? `${state.active_sessions} sesi aktif` : ""].filter(Boolean).join(", ") || "kosong";
}

export default function AdminAudit() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(empty);
  const [draft, setDraft] = useState(empty);
  const loader = useCallback(() => listAdminAudit(page, filters), [page, filters]);
  const resource = useAdminResource(loader);
  const { data, loading } = resource;
  const set = (patch: Partial<AuditFilters>) => setDraft({ ...draft, ...patch });
  return <AdminPage title="Audit" description="Catatan masuk dan perubahan akun, disimpan 90 hari. Waktu filter memakai UTC." resource={resource}>
    <form className="filters filters--fields" onSubmit={(event) => {
      event.preventDefault();
      setFilters({ ...draft, since: draft.since ? `${draft.since}:00Z` : "", until: draft.until ? `${draft.until}:00Z` : "" }); setPage(1);
    }}>
      <label className="field">Dari<input className="input" type="datetime-local" value={draft.since} onChange={(event) => set({ since: event.target.value })} /></label>
      <label className="field">Sampai<input className="input" type="datetime-local" min={draft.since || undefined} value={draft.until} onChange={(event) => set({ until: event.target.value })} /></label>
      <label className="field">Aksi<select className="input" value={draft.action} onChange={(event) => set({ action: event.target.value })}><option value="">Semua aksi</option>{Object.entries(actions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="field">Hasil<select className="input" value={draft.outcome} onChange={(event) => set({ outcome: event.target.value })}><option value="">Semua hasil</option><option value="success">Berhasil</option><option value="failure">Gagal</option></select></label>
      <label className="field">Pelaku<input className="input" value={draft.actor_id} maxLength={36} placeholder="ID akun" onChange={(event) => set({ actor_id: event.target.value })} /></label>
      <label className="field">Target<input className="input" value={draft.target_id} maxLength={36} placeholder="ID akun" onChange={(event) => set({ target_id: event.target.value })} /></label>
      <div className="filters__actions"><button className="btn" type="submit" disabled={loading}>Terapkan</button><button className="btn btn--soft" type="button" disabled={loading} onClick={() => { setDraft(empty); setFilters(empty); setPage(1); }}>Reset</button></div>
    </form>
    {data && !data.items.length ? <StatePanel kind="lost" title="Tidak ada catatan"><p>Tidak ada catatan yang sesuai filter.</p></StatePanel> : <>
      <ul className="list audit-list">{data?.items.map((entry) => <li key={entry.id}>
        {entry.outcome === "failure" ? <CircleAlert size={22} className="tone-bad" aria-hidden="true" /> : <CheckCircle2 size={22} className="tone-ok" aria-hidden="true" />}
        <div className="file__text"><strong>{actions[entry.action] || "Tindakan administratif"}, {entry.outcome === "failure" ? "gagal" : "berhasil"}</strong>
          <small>{dateTime(entry.created_at)}{entry.code && entry.code !== "OK" ? `. ${reasons[entry.code] || "Alasan tidak tersedia"}` : ""}</small>
          {(entry.before || entry.after) && <small>{describe(entry.before)} menjadi {describe(entry.after)}</small>}
          <details><summary>Rincian</summary><dl className="kv"><div><dt>Pelaku</dt><dd><code>{entry.actor_id || "Tidak dikenal"}</code></dd></div><div><dt>Target</dt><dd><code>{entry.target_id || "-"}</code></dd></div><div><dt>ID permintaan</dt><dd><code>{entry.request_id || "-"}</code></dd></div></dl></details></div>
      </li>)}</ul>
      {data && <Pagination page={page} totalItems={data.total} pageSize={data.page_size} noun="catatan" loading={loading} onPageChange={setPage} />}
    </>}
  </AdminPage>;
}
