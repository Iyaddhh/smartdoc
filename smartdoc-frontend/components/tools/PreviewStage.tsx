import type { ReactNode } from "react";
import FileSheet from "@/components/ui/FileSheet";
import type { PreviewState } from "@/hooks/usePreview";

/** Loading and failure around any page preview. A failed preview never blocks processing by itself. */
export default function PreviewStage({ preview, name, children, required = false }: { preview: PreviewState; name: string; children: ReactNode; required?: boolean }) {
  if (preview.loading) return <div className="stage stage--center" role="status"><span className="spinner" aria-hidden="true" /><p>Menyiapkan pratinjau…</p></div>;
  if (preview.data) return <div className="stage">{children}</div>;
  return <div className="stage stage--center">
    <FileSheet name={name} width={96} />
    <p>{preview.error || "Berkas ini diproses tanpa pratinjau."}{preview.error && !required && " Anda tetap bisa mencoba memprosesnya."}</p>
    {preview.error && <button type="button" className="btn btn--light btn--sm" onClick={preview.retry}>Coba lagi</button>}
  </div>;
}
