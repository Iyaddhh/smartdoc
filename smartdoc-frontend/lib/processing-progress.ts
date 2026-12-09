import type { JobStatus } from "@/lib/api/types";
import { isDownloadReady } from "./success-feedback";

export function processingProgress(job: JobStatus | null, isPolling: boolean, error?: string | null) {
  const status = error ? "failed" : job?.status ?? (isPolling ? "processing" : "pending");
  if (status === "failed") return { status: "failed", progress: null, message: "Pemrosesan tidak dapat diselesaikan." };
  if (status === "done") return isDownloadReady(job)
    ? { status: "done", progress: 100, message: "Pemrosesan selesai. Berkas hasil siap diunduh." }
    : { status: "failed", progress: null, message: "Proses selesai, tetapi berkas hasil belum tersedia untuk diunduh." };
  if (status === "pending") return { status: "pending", progress: null, message: "Dokumen menunggu giliran pemrosesan." };
  if (status !== "processing") return { status: "failed", progress: null, message: "Status pemrosesan belum dapat dikonfirmasi. Periksa riwayat dokumen." };
  const progress = typeof job?.progress === "number" && Number.isFinite(job.progress) && job.progress >= 0 && job.progress <= 100 ? job.progress : null;
  return { status: "processing", progress, message: "Dokumen sedang diproses. Dialog tidak dapat ditutup selama proses berlangsung." };
}
