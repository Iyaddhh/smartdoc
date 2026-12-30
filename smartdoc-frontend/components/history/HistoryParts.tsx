import Progress from "@/components/ui/Progress";
import type { DocumentItem } from "@/lib/api/types";
import { formatBytes, timeLeft } from "@/lib/format";

export function documentName(document: DocumentItem) {
  return document.custom_name || document.output_file || document.original_file || "Dokumen";
}
/** File type of the result; the display name may have been renamed without an extension. */
export function documentFile(document: DocumentItem) {
  return document.output_file || document.custom_name || document.original_file || "";
}

/** How long the result can still be downloaded, or why it cannot. */
export function Availability({ document }: { document: DocumentItem }) {
  if (document.status === "failed") return <span className="badge badge--red">Gagal</span>;
  if (document.status !== "done") return <span className="badge badge--blue">Diproses</span>;
  if (!document.download_available) return <span className="badge">Kedaluwarsa</span>;
  const left = document.expires_at ? timeLeft(document.expires_at) : null;
  return <span className={`badge ${left?.soon ? "badge--amber" : "badge--blue"}`}>{left?.text ?? "Tersedia"}</span>;
}

export function Quota({ used, limit }: { used: number; limit: number }) {
  const percent = limit > 0 ? Math.min(100, Math.round(used / limit * 100)) : 0;
  return <div className="quota"><Progress small value={percent} label="Pemakaian riwayat" /><span className="muted small">{formatBytes(used)} dari {formatBytes(limit)} terpakai</span></div>;
}

export function RowsSkeleton({ rows = 4 }: { rows?: number }) {
  return <div className="list" role="status" aria-label="Memuat riwayat">{Array.from({ length: rows }, (_, index) => <div key={index} className="list__item" aria-hidden="true">
    <span className="skeleton skeleton--sheet" /><div className="file__text"><span className="skeleton skeleton--line" /><span className="skeleton skeleton--short" /></div><span className="skeleton skeleton--dot" />
  </div>)}</div>;
}
