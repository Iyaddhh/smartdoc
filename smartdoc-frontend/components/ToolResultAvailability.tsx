"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { chainHref, chainTargetsFor } from "@/lib/result-chain";
import { getDocument } from "@/lib/api/documents";
import type { DocumentItem } from "@/lib/api/types";

/** Explains how long a private tool result stays downloadable; results are always temporary. */
export default function ToolResultAvailability({ documentId, done }: { documentId: string | null; done: boolean }) {
  const [document, setDocument] = useState<DocumentItem | null>(null);
  const [error, setError] = useState("");
  const pathname = usePathname();
  useEffect(() => {
    let active = true;
    async function load() {
      if (!done || !documentId) { if (active) setDocument(null); return; }
      const response = await getDocument(documentId);
      if (!active) return;
      if (response.success && response.data) { setDocument(response.data); setError(""); }
      else setError(response.message);
    }
    void load();
    return () => { active = false; };
  }, [done, documentId]);
  if (!done || (!document && !error)) return null;
  return <section className="tool-storage workspace-form--panel" aria-label="Ketersediaan hasil">
    {document && <>
      <strong>{document.download_available ? "Hasil sementara" : "Berkas sudah tidak tersedia"}</strong>
      {document.expires_at && document.download_available && <p className="field-hint">Tersedia untuk diunduh hingga {new Date(document.expires_at).toLocaleString("id-ID")}. Setelah itu berkas dibersihkan; riwayat tetap ada.</p>}
      {document.download_available && documentId && chainTargetsFor(document.output_file, pathname).length > 0 && <nav className="chain-links" aria-label="Lanjutkan hasil ke tool lain">
        <span>Lanjutkan dengan</span>
        {chainTargetsFor(document.output_file, pathname).map((target) => <Link key={target.tool} className="ui-button" href={chainHref(target, documentId)}>{target.label}</Link>)}
      </nav>}
    </>}
    {error && <p role="alert" className="guest-error">{error}</p>}
  </section>;
}
