"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { sessionFetch } from "@/lib/session";
import type { UserRole } from "@/lib/auth-token";
import { getHomePath } from "@/lib/auth-token";
import PageHeading from "@/components/ui/PageHeading";
import TextField from "@/components/ui/TextField";
import ErrorScreen from "@/components/errors/ErrorScreen";
import Notice, { ErrorText } from "@/components/ui/Notice";
import StateArt from "@/components/ui/StateArt";
import FileSheet from "@/components/ui/FileSheet";
import PublicShell from "@/components/layout/PublicShell";
import LogoutPanel from "./LogoutPanel";
import { showToast } from "@/components/Toast";
import GoogleAuth from "./GoogleAuth";
import { googleReturnCode } from "@/lib/google-auth";

type Mode = "login" | "register" | "forgot-password" | "reset-password" | "verify-email" | "check-email" | "onboarding";
const headings: Record<Mode, [string, string]> = { login: ["Masuk ke", "SmartDoc"], register: ["Buat", "akun"], "forgot-password": ["Lupa", "password"], "reset-password": ["Buat password", "baru"], "verify-email": ["Buat", "password"], "check-email": ["Periksa", "email Anda"], onboarding: ["Lengkapi", "profil"] };
const intros: Partial<Record<Mode, string>> = {
  register: "Kami kirim tautan ke email Anda. Password dibuat setelah tautan dibuka.",
  "check-email": "Kalau alamat ini bisa didaftarkan, tautannya segera masuk. Lihat juga folder spam. Belum menerima email? Kirim ulang di bawah.",
  "verify-email": "Setelah ini akun Anda langsung aktif.",
  "forgot-password": "Kami kirim tautan untuk membuat password baru.",
  onboarding: "Nama ini hanya tampil di akun Anda.",
};
const submitLabels: Record<Mode, string> = { login: "Masuk", register: "Daftar", "forgot-password": "Kirim tautan", "reset-password": "Simpan password", "verify-email": "Simpan dan masuk", "check-email": "Kirim ulang", onboarding: "Simpan profil" };

/** standalone marks /auth/* routes, which have no workspace around them. */
export default function AuthScreen({ mode, role = "user", standalone = false }: { mode: Mode; role?: UserRole; standalone?: boolean }) {
  const { user, login, retryAuth, acceptProfile, isLoading, authErrorStatus } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  useEffect(() => {
    if (mode === "login" && !isLoading && user) {
      const googleError = googleReturnCode(window.location.search);
      router.replace(googleError && user.role === "user" ? `/auth/onboarding?google_error=${googleError}` : user.onboarding_complete && !(user.role === "user" && user.needs_password) ? getHomePath(user.role) : "/auth/onboarding");
    }
    if (mode === "onboarding" && !isLoading && !user && !authErrorStatus) router.replace("/login");
  }, [mode, user, isLoading, authErrorStatus, router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    const form = new FormData(event.currentTarget);
    setBusy(true); setError(""); setMessage("");
    try {
      if (mode === "login") {
        const result = await login(String(form.get("email")), String(form.get("password")), role, form.has("remember_me"));
        if (!result.success) throw new Error(result.error);
        return; // AuthContext loads the profile and the effect routes to onboarding/workspace.
      }
      let path: string = mode === "check-email" ? "resend-verification" : mode;
      const payload: Record<string, unknown> = Object.fromEntries(form.entries());
      if (mode === "register") payload.accept_terms = form.has("accept_terms");
      if (mode === "verify-email" || mode === "reset-password") {
        payload.token = new URLSearchParams(window.location.search).get("token") || "";
      }
      if (mode === "onboarding") { path = "profile"; payload.timezone = "Asia/Jakarta"; }
      const response = await sessionFetch(`/api/auth/${path}`, { method: mode === "onboarding" ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }, mode === "onboarding");
      const body = await response.json();
      if (!response.ok || body?.success !== true) throw new Error(body?.error || body?.message || "Respons server tidak valid.");
      if (![200, 201].includes(response.status)) throw new Error("Permintaan masih diproses. Periksa status sebelum mencoba lagi.");
      if (["verify-email", "onboarding"].includes(mode) && (!body.data?.id || !["user", "admin"].includes(body.data.role))) throw new Error("Profil belum dapat dikonfirmasi. Coba muat ulang.");
      if (mode === "register") router.push("/auth/check-email");
      else if (mode === "verify-email") { acceptProfile(body.data); showToast("success", "Email berhasil diverifikasi. Lengkapi profil Anda."); router.replace("/auth/onboarding"); }
      else if (mode === "onboarding") { acceptProfile(body.data); showToast("success", "Profil berhasil disimpan."); router.replace(getHomePath(body.data.role)); }
      else if (mode === "reset-password") { retryAuth(); setMessage("Password berhasil diperbarui."); }
      else setMessage("Jika alamat email memenuhi syarat, instruksi akan dikirim. Periksa kotak masuk dan folder spam Anda.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Koneksi gagal."); }
    finally { inFlight.current = false; setBusy(false); }
  }

  const needsEmail = ["login", "register", "forgot-password", "check-email"].includes(mode);
  const creatingPassword = mode === "onboarding" && user?.role === "user" && user.needs_password === true;
  const needsPassword = ["login", "verify-email", "reset-password"].includes(mode) || creatingPassword;
  const editingProfile = mode === "onboarding" && !!user?.onboarding_complete;
  if (mode === "onboarding" && !isLoading && authErrorStatus) {
    return <ErrorScreen status={authErrorStatus} onRetry={authErrorStatus === 403 ? undefined : retryAuth} />;
  }
  const [lead, accent] = mode === "login" && role === "admin" ? ["Masuk sebagai", "admin"] : headings[mode];
  const title = <><span className="thin">{lead}</span> {accent}</>;
  const label = busy ? <><span className="spinner" aria-hidden="true" />Memproses…</> : isLoading ? "Memuat sesi…" : editingProfile ? "Simpan perubahan" : submitLabels[mode];
  const profileFields = mode === "onboarding" && <>
    <label className="field">Nama tampilan<input className="input" name="display_name" required maxLength={100} defaultValue={user?.display_name || ""} disabled={busy} /></label>
    <dl className="kv">{editingProfile && <div><dt>Email</dt><dd>{user?.email}</dd></div>}<div><dt>Zona waktu</dt><dd>WIB (UTC+7)</dd></div></dl>
  </>;
  const form = <form method="post" onSubmit={submit} className="stack" aria-busy={busy}>
    {needsEmail && <label className="field">Email<TextField type="email" name="email" placeholder="nama@email.com" autoComplete="email" required disabled={busy} /></label>}
    {profileFields}
    {creatingPassword && <p className="muted">Buat password supaya Anda juga bisa masuk dengan email. Masuk dengan Google tetap bisa.</p>}
    {needsPassword && <label className="field">Password<TextField type="password" name="password" placeholder={mode === "login" ? "Password Anda" : "Minimal 8 karakter"} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={8} maxLength={72} disabled={busy} /></label>}
    {(mode === "verify-email" || creatingPassword) && <label className="field">Ulangi password<TextField type="password" name="confirm_password" placeholder="Ketik sekali lagi" required maxLength={72} autoComplete="new-password" disabled={busy} /></label>}
    {mode === "register" && <label className="check"><input type="checkbox" name="accept_terms" required disabled={busy} /><span>Saya menyetujui <Link className="link" href="/terms">ketentuan penggunaan</Link></span></label>}
    {mode === "login" && <div className="row row--between auth-options">
      <label className="check"><input type="checkbox" name="remember_me" disabled={busy} />Ingat saya 30 hari</label>
      <Link className="link" href="/auth/forgot-password">Lupa password?</Link>
    </div>}
    <ErrorText>{error}</ErrorText>
    {message && mode !== "reset-password" && <Notice tone="ok" title="Periksa email Anda">{message}</Notice>}
    <button type="submit" className={`btn btn--lg${mode === "check-email" ? " btn--soft" : ""}${editingProfile ? "" : " btn--block"}`} disabled={busy || isLoading} aria-busy={busy}>{label}</button>
  </form>;

  if (editingProfile && user) {
    const profile = <section>
    <PageHeading title={user.role === "admin" ? "Profil admin" : "Pengaturan"} />
    <div className="settings-grid">
      <section className="panel stack" aria-labelledby="profile-title"><h2 id="profile-title">Profil</h2>{form}</section>
      <div className="stack stack--lg">
        {user.role === "user" && <GoogleAuth intent="link" linked={user.google_linked} disabled={busy || isLoading} onBusyChange={setBusy} framed />}
        <LogoutPanel />
      </div>
    </div>
  </section>;
    return standalone ? <PublicShell sky><div className="wrap auth-profile">{profile}</div></PublicShell> : profile;
  }

  const done = mode === "reset-password" && message;
  const card = <section className="auth-card">
    {mode === "check-email" && <StateArt kind="mail" />}
    {done ? <>
      <StateArt kind="done" /><h1><span className="thin">Password</span> sudah diganti</h1>
      <p className="muted" role="status">Perangkat lain sudah dikeluarkan. Masuk lagi dengan password baru.</p>
      <Link className="btn btn--lg btn--block" href="/login">Masuk</Link>
    </> : <>
      <h1>{title}</h1>
      {intros[mode] && <p className="muted" role={mode === "check-email" ? "status" : undefined}>{intros[mode]}</p>}
      {form}
      {role === "user" && ["login", "register"].includes(mode) && <GoogleAuth disabled={busy || isLoading} onBusyChange={setBusy} />}
      {mode === "onboarding" && user?.role === "user" && <GoogleAuth intent="link" linked={user.google_linked} disabled={busy || isLoading} onBusyChange={setBusy} />}
      {mode === "login" && role === "user" && <p className="auth-foot">Belum punya akun? <Link className="link" href="/register">Daftar</Link></p>}
      {mode === "register" && <p className="auth-foot">Sudah punya akun? <Link className="link" href="/login">Masuk</Link></p>}
      {["forgot-password", "verify-email", "check-email", "reset-password"].includes(mode) && <p className="auth-foot"><Link className="link" href="/login">Kembali ke halaman masuk</Link></p>}
    </>}
  </section>;
  const pitch = role === "user" && (mode === "login" || mode === "register");
  return <PublicShell sky action={mode === "login" && role === "user" ? { href: "/register", label: "Daftar" } : undefined}>
    <div className={`wrap auth${pitch ? " auth--split" : ""}`}>
      {pitch && <div className="auth-pitch">
        <p className="auth-pitch__title">{mode === "login" ? <><span className="thin">Lanjutkan</span> dokumen Anda.</> : <><span className="thin">Cukup dengan</span> email Anda.</>}</p>
        <p>{mode === "login" ? "Hasil tersimpan sementara di riwayat dan bisa diunduh ulang selama masih berlaku." : "Riwayat hasil, batas berkas lebih besar, kompres sampai 10 berkas sekaligus, dan preset watermark. Gratis."}</p>
        <div className="auth-sheets" aria-hidden="true"><FileSheet name="docx" width={92} /><FileSheet name="pdf" width={110} /><FileSheet name="xlsx" width={92} /></div>
      </div>}
      {card}
    </div>
  </PublicShell>;
}
