"use client";
import { useCallback, useState } from "react";
import { listAdminAudit } from "@/lib/api/admin";
import type { AuditFilters, AuditState } from "@/lib/api/admin-types";
import { AdminHeading, ErrorMessage, Pagination, dateTime, useAdminResource } from "./shared";

const empty: AuditFilters = { since: "", until: "", actor_id: "", target_id: "", action: "", outcome: "" };
const actions: Record<string, string> = { "auth.user.login": "Login User", "auth.admin.login": "Login Admin", "admin.access": "Akses administrasi", "account.updated": "Pengaturan akun diperbarui", "sessions.revoked": "Pencabutan sesi" };
const reasons: Record<string, string> = { OK: "Selesai", INVALID_CREDENTIALS: "Credentials tidak valid", ACCOUNT_UNAVAILABLE: "Akun atau portal tidak tersedia", EMAIL_UNVERIFIED: "Email belum diverifikasi", UNAUTHENTICATED: "Sesi tidak valid", FORBIDDEN: "Akses ditolak", NOT_FOUND: "Akun tidak ditemukan", CONFLICT: "Data konflik", STALE_ACCOUNT: "Snapshot akun sudah berubah", ADMIN_PROTECTED: "Akun Admin dilindungi", INVALID_INPUT: "Input tidak valid", RATE_LIMITED: "Batas percobaan tercapai", INTERNAL_ERROR: "Kesalahan internal", UNAVAILABLE: "Layanan belum tersedia" };
function describe(state: AuditState | null) {
  if (!state) return "—";
  return [typeof state.is_active === "boolean" ? `Akun ${state.is_active ? "aktif" : "nonaktif"}` : "",
    state.storage_quota_mb !== undefined ? `Kuota ${state.storage_quota_mb} MB` : "",
    state.active_sessions !== undefined ? `${state.active_sessions} sesi aktif` : ""].filter(Boolean).join(" · ") || "—";
}

export default function AdminAudit() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(empty);
  const [draft, setDraft] = useState(empty);
  const loader = useCallback(() => listAdminAudit(page, filters), [page, filters]);
  const { data, error, loading, refresh } = useAdminResource(loader);
  return <section className="workspace-page">
    <AdminHeading title="Audit keamanan" description="Login, akses administrasi, dan perubahan akun. Retensi 90 hari; tanpa isi dokumen atau credentials." refresh={refresh} loading={loading} />
    <form className="workspace-toolbar" onSubmit={(event) => {
      event.preventDefault();
      setFilters({ ...draft, since: draft.since ? `${draft.since}:00Z` : "", until: draft.until ? `${draft.until}:00Z` : "" }); setPage(1);
    }}>
      <label>Sejak (UTC)<input type="datetime-local" value={draft.since} onChange={(event) => setDraft({ ...draft, since: event.target.value })} /></label>
      <label>Sampai (UTC)<input type="datetime-local" min={draft.since || undefined} value={draft.until} onChange={(event) => setDraft({ ...draft, until: event.target.value })} /></label>
      <label>UUID aktor<input value={draft.actor_id} maxLength={36} placeholder="Semua aktor" onChange={(event) => setDraft({ ...draft, actor_id: event.target.value })} /></label>
      <label>UUID target<input value={draft.target_id} maxLength={36} placeholder="Semua target" onChange={(event) => setDraft({ ...draft, target_id: event.target.value })} /></label>
      <label>Aksi<select value={draft.action} onChange={(event) => setDraft({ ...draft, action: event.target.value })}><option value="">Semua aksi</option>{Object.entries(actions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Hasil<select value={draft.outcome} onChange={(event) => setDraft({ ...draft, outcome: event.target.value })}><option value="">Semua hasil</option><option value="success">Berhasil</option><option value="failure">Gagal</option></select></label>
      <button className="btn-primary" type="submit" disabled={loading}>Terapkan</button>
      <button className="btn-secondary" type="button" disabled={loading} onClick={() => { setDraft(empty); setFilters(empty); setPage(1); }}>Reset filter</button>
    </form>
    <ErrorMessage message={error} />
    <div className="planner-list">{data?.items.map((entry) => <article className="workspace-card admin-audit-entry" key={entry.id}>
      <h2>{actions[entry.action] || "Tindakan administratif"}</h2><p>{dateTime(entry.created_at)}</p>
      <p><span className={`badge ${entry.outcome === "failure" ? "badge-failed" : "badge-done"}`}>{entry.outcome === "failure" ? "Gagal" : "Berhasil"}</span> {entry.code ? reasons[entry.code] || "Alasan tidak tersedia" : ""}</p>
      <dl><div><dt>Aktor</dt><dd><code>{entry.actor_id || "—"}</code></dd></div><div><dt>Target</dt><dd><code>{entry.target_id || "—"}</code></dd></div><div><dt>ID permintaan</dt><dd><code>{entry.request_id || "—"}</code></dd></div>
        {(entry.before || entry.after) && <><div><dt>Sebelum</dt><dd>{describe(entry.before)}</dd></div><div><dt>Sesudah</dt><dd>{describe(entry.after)}</dd></div></>}
      </dl>
    </article>)}</div>
    {!loading && data && !data.items.length && <p>Tidak ada event keamanan yang sesuai filter.</p>}
    <Pagination data={data} page={page} onChange={setPage} disabled={loading} />
  </section>;
}
