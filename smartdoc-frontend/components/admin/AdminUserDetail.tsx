"use client";
import { useCallback, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Notice from "@/components/ui/Notice";
import { getAccount, revokeAccountSessions, updateAccount } from "@/lib/api/admin";
import type { AccountDetail } from "@/lib/api/admin-types";
import { useAuth } from "@/lib/AuthContext";
import { dateTime } from "@/lib/format";
import { showResult, showSuccess, showUnfinished } from "@/components/Result";
import { isCompletedResponse } from "@/lib/success-feedback";
import { AdminPage, useAdminResource } from "./shared";

export default function AdminUserDetail({ id }: { id: string }) {
  const loader = useCallback(() => getAccount(id), [id]);
  const resource = useAdminResource(loader);
  const { data: account, loading, refresh } = resource;
  const [dialog, setDialog] = useState<"save" | "revoke" | null>(null);
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [draftActive, setDraftActive] = useState<boolean | undefined>();
  const [conflictedAccount, setConflictedAccount] = useState<AccountDetail | null>(null);
  const conflict = Boolean(account && conflictedAccount === account);
  const inFlight = useRef(false);
  function reload() { refresh(); }
  function begin() { if (inFlight.current || loading) return false; inFlight.current = true; setBusy(true); return true; }
  function finish() { inFlight.current = false; setBusy(false); }
  function request(event: FormEvent) { event.preventDefault(); if (account && !conflict) setDialog("save"); }
  async function save(active: boolean) {
    if (!account || conflict) return;
    if (!begin()) return;
    try {
      const response = await updateAccount(account.id, { is_active: active, expected: { is_active: account.is_active } });
      if (response.httpStatus === 409) { setConflictedAccount(account); setDialog(null); showResult({ kind: "wait", title: "Data akun ini baru saja berubah", message: "Muat data terbaru dan periksa status akun sebelum menyimpan ulang.", action: { label: "Muat data terbaru", run: refresh } }); }
      else if (!isCompletedResponse(response)) showUnfinished(response, "Perubahan belum disimpan");
      else {
        setDraftActive(undefined); setConflictedAccount(null); setDialog(null);
        showSuccess(active ? "Akun ini aktif dan bisa masuk lagi." : "Akun ini nonaktif dan sudah keluar dari semua perangkat.", "Perubahan disimpan"); refresh();
      }
    } finally { finish(); }
  }
  async function revoke() {
    if (!account || !begin()) return;
    try {
      const response = await revokeAccountSessions(account.id);
      if (!isCompletedResponse(response)) showUnfinished(response, "Sesi belum dicabut");
      else { setDialog(null); showSuccess("Akun ini harus masuk lagi di semua perangkatnya.", "Semua sesi dicabut"); }
    } finally { finish(); }
  }
  const active = draftActive ?? account?.is_active ?? false;
  const changed = Boolean(account && active !== account.is_active);
  const locked = busy || loading;
  return <>
    <Link className="link back-link" href="/administration/users"><ChevronLeft size={18} aria-hidden="true" />Semua pengguna</Link>
    <AdminPage title={account?.email ?? "Detail pengguna"} resource={{ ...resource, refresh: reload }}>{account && <div className="stack">
      {conflict && <Notice tone="warn" title="Data akun ini baru saja berubah" actions={<button type="button" className="btn btn--light btn--sm" disabled={locked} onClick={reload}>Muat data terbaru</button>}>Perubahan Anda belum disimpan. Muat data terbaru, lalu periksa lagi.</Notice>}
      {conflictedAccount && !conflict && <Notice>Data terbaru sudah dimuat. Periksa status akun sebelum menyimpan ulang.</Notice>}
      <div className="settings-grid">
        <section className="panel"><h2>Informasi akun</h2><dl className="kv">
          <div><dt>Nama</dt><dd>{account.display_name || "Belum diisi"}</dd></div><div><dt>Peran</dt><dd>{account.role === "admin" ? "Admin" : "Pengguna"}</dd></div>
          <div><dt>Verifikasi email</dt><dd>{account.email_verified ? "Terverifikasi" : "Belum terverifikasi"}</dd></div><div><dt>Profil awal</dt><dd>{account.onboarding_complete ? "Lengkap" : "Belum lengkap"}</dd></div>
          <div><dt>Terdaftar</dt><dd>{dateTime(account.created_at)}</dd></div><div><dt>ID akun</dt><dd><code>{account.id}</code></dd></div></dl></section>
        <div className="stack stack--lg">
          <form className="panel stack" onSubmit={request}><h2>Akses</h2>
            <label className="switch"><span>Akun aktif<small>{account.role === "admin" ? "Akun Admin tidak bisa dinonaktifkan dari sini." : "Kalau dimatikan, pengguna langsung keluar dan tidak bisa masuk."}</small></span><input type="checkbox" role="switch" name="active" disabled={locked || account.role === "admin"} checked={active} onChange={(event) => setDraftActive(event.target.checked)} /></label>
            {account.role !== "admin" && <button type="submit" className="btn" disabled={locked || conflict || !changed}>Simpan perubahan</button>}</form>
          <section className="panel stack"><h2>Sesi masuk</h2><p className="muted">Keluarkan akun ini dari semua perangkat.</p><button type="button" className="btn btn--danger-soft" disabled={locked} onClick={() => { setDialog("revoke"); }}>Cabut semua sesi</button></section>
        </div>
      </div>
      <ConfirmDialog open={dialog === "save"} title={`${active ? "Aktifkan" : "Nonaktifkan"} ${account.email}?`} confirmLabel={active ? "Aktifkan akun" : "Nonaktifkan akun"} danger={!active} busy={busy} onConfirm={() => void save(active)} onClose={() => setDialog(null)}>
        <p>{active ? "Pengguna bisa masuk lagi dengan password yang sama." : "Akun langsung keluar dari semua perangkat. Datanya tidak dihapus, dan akun bisa diaktifkan lagi."}</p></ConfirmDialog>
      <ConfirmDialog open={dialog === "revoke"} title="Cabut semua sesi?" confirmLabel="Cabut semua sesi" danger busy={busy} onConfirm={() => void revoke()} onClose={() => setDialog(null)}>
        <p>{account.email} harus masuk lagi di semua perangkatnya.{account.id === user?.id && " Anda juga akan keluar dari sesi ini."}</p></ConfirmDialog>
    </div>}</AdminPage>
  </>;
}
