"use client";

import Progress from "@/components/ui/Progress";
import StateArt from "@/components/ui/StateArt";
import { formatBytes } from "@/lib/format";
import type { UploadProgress } from "@/lib/upload-request";

function duration(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Upload shows bytes really sent; processing shows a percentage only when the service reports one. */
export default function ProcessingView({ title, name, upload, progress, message, elapsed, guest, onCancel }: {
  title: string; name: string; upload: UploadProgress | null; progress: number | null; message: string; elapsed: number; guest: boolean; onCancel: () => void;
}) {
  const percent = upload && upload.total > 0 ? Math.floor(upload.loaded / upload.total * 100) : null;
  return <section className="state process" aria-label="Proses dokumen">
    <StateArt kind={upload ? "upload" : "work"} width={140} />
    <h2>{upload ? "Mengunggah berkas" : title}</h2>
    <p>{name}</p>
    <div className="process__bar">
      <Progress value={upload ? percent : progress} label={upload ? "Unggahan" : "Pemrosesan"} />
      <div className="progress-meta">
        <strong>{upload ? percent === null ? "Menyiapkan" : `${percent}%` : progress === null ? "Sedang dikerjakan" : `${progress}%`}</strong>
        <span className="muted num">{upload ? upload.total > 0 && `${formatBytes(upload.loaded)} dari ${formatBytes(upload.total)}` : `Berjalan ${duration(elapsed)}`}</span>
      </div>
    </div>
    <p className="sr-only" role="status" aria-live="polite">{upload ? "Berkas sedang diunggah." : message}</p>
    {upload ? <button type="button" className="btn btn--soft" onClick={onCancel}>Batalkan unggahan</button>
      : <p className="small">{guest ? "Jangan tutup halaman ini sampai selesai." : "Hasilnya juga masuk ke riwayat Anda."}</p>}
  </section>;
}
