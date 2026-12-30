"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { sessionFetch } from "@/lib/session";
import { googleAuthorizationUrl, googleReturnError } from "@/lib/google-auth";
import Notice, { ErrorText } from "@/components/ui/Notice";

export default function GoogleAuth({ intent = "login", linked = false, disabled = false, framed = false, onBusyChange }: {
  intent?: "login" | "link"; linked?: boolean; disabled?: boolean; framed?: boolean; onBusyChange: (busy: boolean) => void;
}) {
  const [phase, setPhase] = useState<"loading" | "ready" | "disabled" | "error">("loading");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const inFlight = useRef(false);

  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) { inFlight.current = false; setBusy(false); onBusyChange(false); }
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [onBusyChange]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const feedback = googleReturnError(window.location.search);
      try {
        const response = await sessionFetch("/api/auth/google/config", undefined, false);
        const body = await response.json();
        if (!response.ok || body?.success !== true || typeof body.data?.enabled !== "boolean") throw new Error();
        if (active) { setPhase(body.data.enabled ? "ready" : "disabled"); setError(feedback); }
      } catch { if (active) { setPhase("error"); setError(feedback); } }
    };
    void load();
    return () => { active = false; };
  }, [revision]);

  async function start() {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); onBusyChange(true); setError("");
    try {
      const response = await sessionFetch("/api/auth/google/start", { method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intent }),
      }, intent === "link");
      const body = await response.json();
      if (!response.ok || response.status !== 200 || body?.success !== true) throw new Error(body?.message || "Login Google belum dapat dimulai.");
      const target = googleAuthorizationUrl(body.data?.authorization_url);
      if (!target) throw new Error("Alamat login Google tidak valid. Silakan coba lagi.");
      window.location.assign(target);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal terhubung. Silakan coba lagi.");
      inFlight.current = false; setBusy(false); onBusyChange(false);
    }
  }

  if (phase === "disabled" && !error && !linked) return null;
  return <section className={framed ? "panel stack" : "stack stack--sm"} aria-label={intent === "link" ? "Akun Google" : "Masuk dengan Google"}>
    {intent === "link" && <h2>Akun Google</h2>}
    <ErrorText>{error}</ErrorText>
    {linked ? <Notice tone="ok">Google sudah terhubung. Anda bisa masuk dengan Google atau password.</Notice>
      : phase === "ready" ? <>
        {intent === "link" && <p className="muted">Hubungkan akun Google dengan email yang sama, supaya bisa masuk tanpa mengetik password.</p>}
        <button type="button" className="btn btn--light btn--google btn--block" onClick={start} disabled={disabled || busy} aria-busy={busy}>
          <Image src="/google-g.png" alt="" width={20} height={20} />
          <span>{busy ? "Menghubungkan…" : intent === "link" ? "Hubungkan Google" : "Lanjutkan dengan Google"}</span>
        </button>
      </> : phase === "loading" ? <span className="skeleton" style={{ height: 46, borderRadius: 23 }} role="status" aria-label="Memuat pilihan Google" />
        : phase === "error" ? <div className="stack stack--sm"><p className="muted" role="status">Pilihan Google belum bisa dimuat.</p><button type="button" className="btn btn--soft btn--sm" disabled={disabled || busy} onClick={() => setRevision((value) => value + 1)}>Coba lagi</button></div> : null}
  </section>;
}
