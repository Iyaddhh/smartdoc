"use client";
import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { getDocument } from "@/lib/api/documents";
import type { DocumentItem } from "@/lib/api/types";
import { formatBytes } from "@/lib/format";

export type SourceState = { status: "loading" } | { status: "ready"; document: DocumentItem } | { status: "error"; message: string };

/** Loads an owned temporary result used as chained input (FR-11). */
export function useSourceResult(sourceId: string | null): [SourceState, () => void] {
  const [loaded, setLoaded] = useState<{ key: string; state: SourceState } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${sourceId}:${attempt}`;
  useEffect(() => {
    if (!sourceId) return;
    let active = true;
    void getDocument(sourceId).then((response) => {
      if (!active) return;
      const state: SourceState = response.success && response.data?.download_available
        ? { status: "ready", document: response.data }
        : { status: "error", message: response.success
          ? "Hasil sumber sudah tidak tersedia. Unggah berkas atau jalankan tools kembali."
          : response.message || "Hasil sumber tidak dapat dimuat." };
      setLoaded({ key, state });
    });
    return () => { active = false; };
  }, [sourceId, attempt, key]);
  return [loaded?.key === key ? loaded.state : { status: "loading" }, () => setAttempt((value) => value + 1)];
}

export default function SourceResultCard({ state, onClear, onRetry, disabled }: {
  state: SourceState; onClear: () => void; onRetry: () => void; disabled?: boolean;
}) {
  return <section className="source-result workspace-form--panel" aria-label="Berkas dari riwayat" aria-busy={state.status === "loading"}>
    {state.status === "loading" && <p role="status">Memuat hasil dari riwayat…</p>}
    {state.status === "ready" && <div className="source-result-summary">
      <span className="source-result-icon" aria-hidden="true"><FileText size={20} /></span>
      <div>
        <strong>{state.document.custom_name || state.document.output_file || "Hasil sebelumnya"}</strong>
        <p className="field-hint">Dari riwayat · {formatBytes(state.document.output_size || 0)}{state.document.expires_at ? ` · berlaku sampai ${new Date(state.document.expires_at).toLocaleString("id-ID")}` : ""}</p>
      </div>
    </div>}
    {state.status === "error" && <div><p role="alert" className="guest-error">{state.message}</p><button type="button" className="ui-button" onClick={onRetry}>Coba muat ulang</button></div>}
    <button type="button" className="ui-button" onClick={onClear} disabled={disabled}>Gunakan berkas lain</button>
  </section>;
}
