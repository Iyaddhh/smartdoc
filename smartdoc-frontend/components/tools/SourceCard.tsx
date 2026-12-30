import { ErrorText } from "@/components/ui/Notice";
import type { SourceState } from "@/hooks/useSourceResult";
import { formatBytes } from "@/lib/format";
import FileLine from "./FileLine";

/** The chosen input: an uploaded file, or an earlier result continued from history (FR-11). */
export function ChosenFile({ name, size, pages, disabled, onChange }: { name: string; size: number; pages?: number; disabled?: boolean; onChange: () => void }) {
  return <div className="chosen"><FileLine name={name} detail={`${formatBytes(size)}${pages ? `, ${pages} halaman` : ""}`}>
    <button type="button" className="btn btn--soft btn--sm" disabled={disabled} aria-label={`Ganti berkas ${name}`} onClick={onChange}>Ganti</button>
  </FileLine></div>;
}

export default function SourceCard({ state, onClear, onRetry, disabled }: { state: SourceState; onClear: () => void; onRetry: () => void; disabled?: boolean }) {
  if (state.status === "loading") return <p className="row muted" role="status"><span className="spinner" aria-hidden="true" />Memuat hasil dari riwayat…</p>;
  if (state.status === "error") return <div className="stack stack--sm"><ErrorText>{state.message}</ErrorText><div className="row">
    <button type="button" className="btn btn--soft btn--sm" onClick={onRetry}>Coba lagi</button><button type="button" className="btn btn--soft btn--sm" onClick={onClear}>Pilih berkas lain</button></div></div>;
  const { document } = state;
  return <div className="stack stack--sm"><ChosenFile name={document.custom_name || document.output_file || "Hasil sebelumnya"} size={document.output_size || 0} disabled={disabled} onChange={onClear} /><p className="hint">Diambil dari riwayat Anda, tanpa unggah ulang.</p></div>;
}
