"use client";
import { useRef, useState } from "react";
import { CheckCircle2, CircleDashed, Download, Loader2, XCircle } from "lucide-react";
import FilePicker from "@/components/ui/FilePicker";
import { compressFile } from "@/lib/api/compressor";
import { getJobStatus } from "@/lib/api/jobs";
import { batchDownloadDocuments } from "@/lib/api/documents";
import { MAX_PPTX_MB, validateUpload } from "@/lib/file-validation";
import { formatBytes } from "@/lib/format";
import { MAX_BATCH_FILES, batchSummary, pollDelay, type BatchItem } from "@/lib/batch-compress";
import styles from "@/components/tools/tools.module.css";

const ACCEPT = ".pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png";
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const statusLabel = { waiting: "Menunggu", processing: "Memproses", done: "Selesai", failed: "Gagal" } as const;

/** FR-11 MVP: compress up to 10 files as sequential private jobs, then download one ZIP. */
export default function BatchCompress() {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [pickerKey, setPickerKey] = useState(0);
  const runningRef = useRef(false);
  const update = (id: string, patch: Partial<BatchItem>) => setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));

  async function choose(list: FileList | null) {
    const files = Array.from(list || []);
    setError("");
    if (files.length > MAX_BATCH_FILES) { setError(`Pilih maksimal ${MAX_BATCH_FILES} berkas per antrean.`); setItems([]); return; }
    const next: BatchItem[] = [];
    for (const [index, file] of files.entries()) {
      const check = await validateUpload(file, { accept: ACCEPT, maxSizeMB: MAX_PPTX_MB, allowLargePptx: true });
      next.push({ id: `${index}-${file.name}-${file.size}`, file, status: check.valid ? "waiting" : "failed", message: check.valid ? undefined : check.error });
    }
    setItems(next);
  }

  async function processItem(item: BatchItem) {
    update(item.id, { status: "processing", message: undefined });
    let response = await compressFile(item.file);
    for (let attempt = 0; response.httpStatus === 429 && attempt < 5; attempt += 1) {
      await wait(3000);
      response = await compressFile(item.file);
    }
    const jobId = response.data?.job_id;
    const documentId = response.data?.document_id;
    if (!response.success || response.httpStatus !== 202 || !jobId || !documentId) {
      const uncertain = !response.httpStatus || response.httpStatus >= 500;
      update(item.id, { status: "failed", message: uncertain ? "Status pengiriman belum pasti. Periksa Riwayat Dokumen sebelum mengulang." : response.message || "Berkas tidak dapat diproses." });
      return;
    }
    update(item.id, { documentId });
    for (let attempt = 0; attempt < 300; attempt += 1) {
      await wait(pollDelay(attempt));
      const status = await getJobStatus(jobId);
      const job = status.data;
      if (!status.success || !job) continue;
      if (job.status === "done") {
        update(item.id, job.download_available
          ? { status: "done", outputSize: job.output_size ?? null }
          : { status: "failed", message: "Proses selesai tetapi hasil tidak tersedia." });
        return;
      }
      if (job.status === "failed") { update(item.id, { status: "failed", message: job.error || "Kompresi gagal." }); return; }
    }
    update(item.id, { status: "failed", message: "Status belum dapat dipastikan. Periksa Riwayat Dokumen." });
  }

  async function start() {
    if (runningRef.current) return;
    runningRef.current = true; setRunning(true); setError("");
    try {
      for (const item of items.filter((entry) => entry.status === "waiting")) await processItem(item);
    } finally { runningRef.current = false; setRunning(false); }
  }

  async function downloadAll() {
    const ids = items.filter((item) => item.status === "done" && item.documentId).map((item) => item.documentId!);
    if (!ids.length || downloading) return;
    setDownloading(true); setError("");
    try {
      const blob = await batchDownloadDocuments(ids);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = "smartdoc_kompresi.zip"; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setError("Unduhan ZIP belum dapat dimulai. Coba lagi atau unduh dari Riwayat Dokumen."); }
    finally { setDownloading(false); }
  }

  function clear() { if (running) return; setItems([]); setError(""); setPickerKey((key) => key + 1); }

  const summary = batchSummary(items);
  return <section className="card batch-compress" aria-labelledby="batch-compress-title" aria-busy={running}>
    <h3 id="batch-compress-title" className={styles.sectionTitle}>Kompres banyak berkas</h3>
    <p className="field-hint">Maksimal {MAX_BATCH_FILES} berkas. Berkas diproses satu per satu; hasil tersedia sementara di Riwayat Dokumen.</p>
    <label className="sr-only" htmlFor="batch-compress-files">Pilih berkas untuk dikompres</label>
    <FilePicker key={pickerKey} id="batch-compress-files" multiple accept={ACCEPT} disabled={running} onChange={(event) => void choose(event.target.files)} />
    {items.length > 0 && <ul className="batch-list" aria-live="polite">{items.map((item) => <li key={item.id} className={`batch-item batch-item--${item.status}`}>
      <span className="batch-status-icon" aria-hidden="true">{item.status === "done" ? <CheckCircle2 size={18} /> : item.status === "failed" ? <XCircle size={18} /> : item.status === "processing" ? <Loader2 size={18} className="animate-spin" /> : <CircleDashed size={18} />}</span>
      <span className="batch-item-copy"><strong title={item.file.name}>{item.file.name}</strong>
        <small>{statusLabel[item.status]} · {formatBytes(item.file.size)}{item.outputSize != null ? ` → ${formatBytes(item.outputSize)}` : ""}{item.message ? ` · ${item.message}` : ""}</small></span>
    </li>)}</ul>}
    {items.length > 0 && <p className="field-hint" role="status">{summary.done} selesai · {summary.failed} gagal · {summary.waiting + summary.processing} tersisa</p>}
    {error && <p role="alert" className="guest-error">{error}</p>}
    <div className="workspace-actions">
      <button type="button" className="ui-button ui-button--primary" disabled={running || !summary.waiting} onClick={() => void start()}>{running ? "Memproses antrean…" : "Mulai kompres"}</button>
      <button type="button" className="ui-button" disabled={running || !summary.done || downloading} onClick={() => void downloadAll()}><Download size={16} aria-hidden="true" />{downloading ? "Menyiapkan ZIP…" : "Unduh semua (ZIP)"}</button>
      <button type="button" className="ui-button" disabled={running || !items.length} onClick={clear}>Kosongkan</button>
    </div>
  </section>;
}
