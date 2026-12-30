"use client";
/* eslint-disable @next/next/no-html-link-for-pages -- Critical fallbacks use document navigation so recovery works without the router or auth context. */

import { useEffect } from "react";
import Logo from "@/components/ui/Logo";
import StateArt from "@/components/ui/StateArt";
import { pageErrors, type PageErrorStatus } from "@/lib/page-errors";

const art = { 403: "locked", 404: "lost", 500: "failed", 503: "wait" } as const;

export default function ErrorScreen({ status, onRetry, busy = false, notice, homeHref = "/", homeLabel = "Ke beranda", allowBack = false }: {
  status: PageErrorStatus;
  onRetry?: () => void;
  busy?: boolean;
  notice?: string;
  homeHref?: "/" | "/dashboard" | "/administration";
  homeLabel?: string;
  allowBack?: boolean;
}) {
  const content = pageErrors[status];
  useEffect(() => {
    const previous = document.title;
    const title = `${content.lead} ${content.title} | SmartDoc`;
    const applyTitle = () => { if (document.title !== title) document.title = title; };
    // Streamed route metadata can arrive after this client fallback mounts.
    const observer = new MutationObserver(applyTitle);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    applyTitle();
    return () => { observer.disconnect(); document.title = previous; };
  }, [content.lead, content.title]);
  function goBack() {
    if (window.history.length > 1) window.history.back();
    else window.location.assign(homeHref);
  }
  return <div className="public public--sky">
    <meta name="robots" content="noindex, nofollow" />
    <header className="public-header"><div className="wrap"><a href="/" className="logo" aria-label="SmartDoc, beranda"><Logo /></a></div></header>
    <main className="wrap error-page" aria-labelledby="error-page-title">
      <StateArt kind={art[status]} width={190} />
      <div>
        <h1 id="error-page-title"><span className="thin">{content.lead}</span> {content.title}</h1>
        <p>{content.description}</p>
        <div className="row">
          {onRetry && <button type="button" className="btn" onClick={onRetry} disabled={busy} aria-busy={busy}>{busy ? <><span className="spinner" aria-hidden="true" />Memeriksa layanan…</> : "Coba lagi"}</button>}
          <a href={homeHref} className={onRetry ? "btn btn--light" : "btn"}>{homeLabel}</a>
          {allowBack && <button type="button" className="btn btn--light" onClick={goBack}>Kembali</button>}
        </div>
        <p className="error-page__notice" role="status" aria-live="polite">{busy ? "Sedang memeriksa ketersediaan layanan." : notice}</p>
        <small className="muted">Kode {status}</small>
      </div>
    </main>
  </div>;
}
