"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Files, History, Lock, Mail, Scaling } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { sessionFetch } from "@/lib/session";
import type { UserRole } from "@/lib/auth-token";
import { getHomePath } from "@/lib/auth-token";
import PageBody from "@/components/ui/PageBody";
import PageHeading from "@/components/ui/PageHeading";
import TextField from "@/components/ui/TextField";
import ErrorScreen from "@/components/errors/ErrorScreen";
import Logo from "@/components/ui/Logo";
import { ErrorText } from "@/components/ui/Notice";
import StateArt from "@/components/ui/StateArt";
import FileSheet from "@/components/ui/FileSheet";
import HeroScene from "@/components/home/HeroScene";
import { USER_LIMITS } from "@/lib/file-validation";
import PublicShell from "@/components/layout/PublicShell";
import LogoutPanel from "./LogoutPanel";
import { showFailure, showResult, showSuccess } from "@/components/Result";
import GoogleAuth from "./GoogleAuth";
import { googleReturnCode, showGoogle } from "@/lib/google-auth";

const benefits = [
  { icon: History, text: "Unduh ulang hasil dari riwayat selama masih berlaku" },
  { icon: Scaling, text: `Dokumen sampai ${USER_LIMITS.doc} MB, PowerPoint ${USER_LIMITS.pptx} MB` },
  { icon: Files, text: "Kompres sampai 10 berkas sekaligus" },
];

type Mode = "login" | "register" | "forgot-password" | "reset-password" | "verify-email" | "check-email" | "onboarding";
const headings: Record<Mode, string> = { login: "Masuk ke SmartDoc", register: "Buat akun", "forgot-password": "Lupa password", "reset-password": "Buat password baru", "verify-email": "Buat password", "check-email": "Periksa email Anda", onboarding: "Lengkapi profil" };
const intros: Partial<Record<Mode, string>> = {
  register: "Kami kirim tautan ke email Anda. Password dibuat setelah tautan dibuka.",
  "check-email": "Kalau alamat ini bisa didaftarkan, tautannya segera masuk. Lihat juga folder spam. Belum menerima email? Kirim ulang di bawah.",
  "verify-email": "Setelah ini akun Anda langsung aktif.",
  "forgot-password": "Kami kirim tautan untuk membuat password baru.",
  onboarding: "Nama ini hanya tampil di akun Anda.",
};
/** Request validation answers with field paths ("body -> token: …") that mean nothing to a reader. */
const invalidInput = (error?: string) => !error || error.includes(" -> ") ? "Isian atau tautan ini tidak valid. Periksa lagi, atau minta tautan baru." : error;
const failures: Record<Mode, string> = { login: "Belum bisa masuk", register: "Belum bisa mendaftar", "forgot-password": "Tautan belum terkirim", "reset-password": "Password belum diganti", "verify-email": "Akun belum aktif", "check-email": "Tautan belum terkirim", onboarding: "Profil belum disimpan" };
const submitLabels: Record<Mode, string> = { login: "Masuk", register: "Daftar", "forgot-password": "Kirim tautan", "reset-password": "Simpan password", "verify-email": "Simpan dan masuk", "check-email": "Kirim ulang", onboarding: "Simpan profil" };

/** standalone marks /auth/* routes, which have no workspace around them. */
export default function AuthScreen({ mode, role = "user", standalone = false }: { mode: Mode; role?: UserRole; standalone?: boolean }) {
  const { user, login, retryAuth, acceptProfile, isLoading, authErrorStatus } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [mismatch, setMismatch] = useState(false);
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
    const form = new FormData(event.currentTarget);
    // A mistake in a field is shown at that field; only outcomes open a dialog.
    const differs = form.has("confirm_password") && form.get("confirm_password") !== form.get("password");
    setMismatch(differs);
    if (differs) return;
    inFlight.current = true;
    setBusy(true);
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
      if (!response.ok || body?.success !== true) throw new Error((response.status === 422 ? invalidInput(body?.error) : body?.error) || body?.message || "Respons server tidak valid.");
      if (![200, 201].includes(response.status)) throw new Error("Permintaan masih diproses. Periksa status sebelum mencoba lagi.");
      if (["verify-email", "onboarding"].includes(mode) && (!body.data?.id || !["user", "admin"].includes(body.data.role))) throw new Error("Profil belum dapat dikonfirmasi. Coba muat ulang.");
      if (mode === "register") router.push("/auth/check-email");
      else if (mode === "verify-email") { acceptProfile(body.data); showSuccess("Tinggal isi nama tampilan Anda.", "Akun sudah aktif"); router.replace("/auth/onboarding"); }
      else if (mode === "onboarding") { acceptProfile(body.data); showSuccess("Nama tampilan Anda sudah diperbarui.", "Profil disimpan"); router.replace(getHomePath(body.data.role)); }
      else if (mode === "reset-password") { retryAuth(); showResult({ kind: "done", title: "Password sudah diganti", message: "Perangkat lain sudah dikeluarkan. Masuk lagi dengan password baru.", action: { label: "Masuk", run: () => router.replace("/login"), always: true } }); }
      else showResult({ kind: "mail", title: "Periksa email Anda", message: "Jika alamat email memenuhi syarat, instruksi akan dikirim. Periksa kotak masuk dan folder spam Anda." });
    } catch (cause) { showFailure(cause instanceof Error ? cause.message : "Koneksi gagal.", failures[mode]); }
    finally { inFlight.current = false; setBusy(false); }
  }

  const needsEmail = ["login", "register", "forgot-password", "check-email"].includes(mode);
  const creatingPassword = mode === "onboarding" && user?.role === "user" && user.needs_password === true;
  const needsPassword = ["login", "verify-email", "reset-password"].includes(mode) || creatingPassword;
  const editingProfile = mode === "onboarding" && !!user?.onboarding_complete;
  if (mode === "onboarding" && !isLoading && authErrorStatus) {
    return <ErrorScreen status={authErrorStatus} onRetry={authErrorStatus === 403 ? undefined : retryAuth} />;
  }
  const title = mode === "login" && role === "admin" ? "Masuk sebagai admin" : headings[mode];
  const label = busy ? <><span className="spinner" aria-hidden="true" />Memproses…</> : isLoading ? "Memuat sesi…" : editingProfile ? "Simpan perubahan" : submitLabels[mode];
  const profileFields = mode === "onboarding" && <>
    <label className="field">Nama tampilan<input className="input" name="display_name" required maxLength={100} defaultValue={user?.display_name || ""} disabled={busy} /></label>
    <dl className="kv">{editingProfile && <div><dt>Email</dt><dd>{user?.email}</dd></div>}<div><dt>Zona waktu</dt><dd>WIB (UTC+7)</dd></div></dl>
  </>;
  const form = <form method="post" onSubmit={submit} className="stack" aria-busy={busy}>
    {needsEmail && <label className="field">Email<TextField icon={Mail} type="email" name="email" placeholder="nama@email.com" autoComplete="email" required disabled={busy} /></label>}
    {profileFields}
    {creatingPassword && <p className="muted">Buat password supaya Anda juga bisa masuk dengan email. Masuk dengan Google tetap bisa.</p>}
    {needsPassword && <label className="field">Password<TextField icon={Lock} type="password" name="password" placeholder={mode === "login" ? "Password Anda" : "Minimal 8 karakter"} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={8} maxLength={72} disabled={busy} /></label>}
    {(mode === "verify-email" || creatingPassword) && <label className="field">Ulangi password<TextField icon={Lock} type="password" name="confirm_password" placeholder="Ketik sekali lagi" required maxLength={72} autoComplete="new-password" aria-invalid={mismatch} disabled={busy} />{mismatch && <ErrorText>Kedua password belum sama.</ErrorText>}</label>}
    {mode === "register" && <label className="check"><input type="checkbox" name="accept_terms" required disabled={busy} /><span>Saya menyetujui <Link className="link" href="/terms">ketentuan penggunaan</Link></span></label>}
    {mode === "login" && <div className="row row--between auth-options">
      <label className="check"><input type="checkbox" name="remember_me" disabled={busy} />Ingat saya 30 hari</label>
      <Link className="link" href="/auth/forgot-password">Lupa password?</Link>
    </div>}
    <button type="submit" className={`btn btn--lg${mode === "check-email" ? " btn--soft" : ""}${editingProfile ? "" : " btn--block"}`} disabled={busy || isLoading} aria-busy={busy}>{label}</button>
  </form>;

  if (editingProfile && user) {
    const profile = <section className="page">
    <PageHeading title={user.role === "admin" ? "Profil admin" : "Pengaturan"} />
    <PageBody><div className="settings-grid">
      <section className="panel stack" aria-labelledby="profile-title"><h2 id="profile-title">Profil</h2>{form}</section>
      <div className="stack stack--lg">
        {showGoogle && user.role === "user" && <GoogleAuth intent="link" linked={user.google_linked} disabled={busy || isLoading} onBusyChange={setBusy} framed />}
        <LogoutPanel />
      </div>
    </div></PageBody>
  </section>;
    return standalone ? <PublicShell sky footer={false}><div className="wrap auth-profile">{profile}</div></PublicShell> : profile;
  }

  const card = <div className="auth-paper">
    <span className="auth-sheet auth-sheet--under" aria-hidden="true" /><span className="auth-sheet" aria-hidden="true" />
    <section className="auth-card">
    <div className="auth-letterhead" aria-hidden="true"><span className="logo"><Logo /></span></div>
    {mode === "check-email" && <StateArt kind="mail" />}
      {/* The logo and the Masuk button already say it; screen readers still get the title. */}
      <h1 className={mode === "login" && role === "user" ? "sr-only" : undefined}>{title}</h1>
      {intros[mode] && <p className="muted" role={mode === "check-email" ? "status" : undefined}>{intros[mode]}</p>}
      {form}
      {showGoogle && role === "user" && ["login", "register"].includes(mode) && <GoogleAuth disabled={busy || isLoading} onBusyChange={setBusy} />}
      {showGoogle && mode === "onboarding" && user?.role === "user" && <GoogleAuth intent="link" linked={user.google_linked} disabled={busy || isLoading} onBusyChange={setBusy} />}
      {mode === "login" && role === "user" && <p className="auth-foot">Belum punya akun? <Link className="link" href="/register">Daftar</Link></p>}
      {mode === "register" && <p className="auth-foot">Sudah punya akun? <Link className="link" href="/login">Masuk</Link></p>}
      {["forgot-password", "verify-email", "check-email", "reset-password"].includes(mode) && <p className="auth-foot"><Link className="link" href="/login">Kembali ke halaman masuk</Link></p>}
    </section>
  </div>;
  const pitch = role === "user" && (mode === "login" || mode === "register");
  return <PublicShell sky footer={false} action={mode === "login" && role === "user" ? { href: "/register", label: "Daftar" } : undefined}>
    <div className="auth-stage"><HeroScene variant="auth" /><div className={`wrap auth${pitch ? " auth--split" : ""}`}>
      {pitch && <div className="auth-pitch">
        <p className="auth-pitch__title">{mode === "login" ? "Lanjutkan dokumen Anda." : "Cukup dengan email Anda."}</p>
        <ul className="auth-benefits">{benefits.map(({ icon: Icon, text }) => <li key={text}><span aria-hidden="true"><Icon size={20} /></span>{text}</li>)}</ul>
        <div className="home-fan auth-sheets" aria-hidden="true">{["xlsx", "docx", "pdf", "pptx", "jpg"].map((type) => <FileSheet key={type} name={type} width={type === "pdf" ? 124 : 102} />)}</div>
      </div>}
      {card}
    </div></div>
  </PublicShell>;
}
