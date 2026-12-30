"use client";
import { useRef, useState } from "react";
import { CheckCircle2, CircleAlert, Clock3, Download, X } from "lucide-react";
import { showFailure } from "@/components/Result";
import FileSheet from "@/components/ui/FileSheet";
import { ErrorText } from "@/components/ui/Notice";
import Progress from "@/components/ui/Progress";
import ResultDialog from "@/components/ui/ResultDialog";
import { compressFile } from "@/lib/api/compressor";
import { getJobStatus } from "@/lib/api/jobs";
import { batchDownloadDocuments } from "@/lib/api/documents";
import { formatBytes } from "@/lib/format";
import { MAX_BATCH_FILES, batchSummary, pollDelay, type BatchItem } from "@/lib/batch-compress";
import { processingProgress } from "@/lib/processing-progress";
import Dropzone from "./Dropzone";
import { EmptyTool } from "./ToolLayout";

const ACCEPT = ".pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png";
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** FR-11 MVP: compress up to 10 files as sequential private jobs, then download one ZIP. */
export default function BatchCompress({ onBusyChange }: { onBusyChange: (busy: boolean) => void }) {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [finished, setFinished] = useState(false);
  const runningRef = useRef(false);
  const update = (id: string, patch: Partial<BatchItem>) => setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));

  function add(files: File[]) {
    if (items.length + files.length > MAX_BATCH_FILES) { setError(`Paling banyak ${MAX_BATCH_FILES} berkas dalam satu antrean.`); return; }
    setError("");
    setItems((current) => [...current, ...files.map((file) => ({ id: crypto.randomUUID(), file, status: "waiting" as const }))]);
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
      update(item.id, { status: "failed", message: uncertain ? "Status pengiriman belum pasti. Periksa Riwayat sebelum mengulang." : response.message || "Berkas tidak dapat diproses." });
      return;
    }
    update(item.id, { documentId });
    for (let attempt = 0; attempt < 300; attempt += 1) {
      await wait(pollDelay(attempt));
      const status = await getJobStatus(jobId);
      const job = status.data;
      if (!status.success || !job) continue;
      update(item.id, { progress: processingProgress(job, true).progress });
      if (job.status === "done") {
        update(item.id, job.download_available
          ? { status: "done", outputSize: job.output_size ?? null }
          : { status: "failed", message: "Proses selesai tetapi hasil tidak tersedia." });
        return;
      }
      if (job.status === "failed") { update(item.id, { status: "failed", message: job.error || "Kompresi gagal." }); return; }
    }
    update(item.id, { status: "failed", message: "Status belum dapat dipastikan. Periksa Riwayat." });
  }

  async function start() {
    if (runningRef.current) return;
    runningRef.current = true; setRunning(true); onBusyChange(true); setError("");
    try {
      for (const item of items.filter((entry) => entry.status === "waiting")) await processItem(item);
    } finally { runningRef.current = false; setRunning(false); onBusyChange(false); }
    setFinished(true);
  }

  async function downloadAll() {
    const ids = items.filter((item) => item.status === "done" && item.documentId).map((item) => item.documentId!);
    if (!ids.length || downloading) return;
    setDownloading(true);
    try {
      const blob = await batchDownloadDocuments(ids);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = "smartdoc_kompresi.zip"; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { showFailure("Coba lagi, atau unduh satu per satu dari Riwayat.", "ZIP belum bisa diunduh"); }
    finally { setDownloading(false); }
  }

  function clear() { if (running) return; setItems([]); setError(""); }

  const summary = batchSummary(items);
  const icon = { waiting: <Clock3 size={22} className="muted" aria-hidden="true" />, processing: <span className="spinner" aria-hidden="true" />, done: <CheckCircle2 size={22} className="tone-ok" aria-hidden="true" />, failed: <CircleAlert size={22} className="tone-bad" aria-hidden="true" /> };
  function detail(item: BatchItem) {
    if (item.status === "done") return `${formatBytes(item.file.size)} menjadi ${formatBytes(item.outputSize ?? 0)}`;
    if (item.status === "failed") return `Gagal: ${item.message}`;
    if (item.status === "waiting") return "Menunggu giliran";
    return item.progress == null ? "Diproses" : `Diproses, ${item.progress}%`;
  }
  if (!items.length) return <EmptyTool tool="compressor" guest={false} error={error}><Dropzone title={`Pilih sampai ${MAX_BATCH_FILES} berkas`} accept={ACCEPT} guest={false} allowLargePptx multiple onFiles={add} /></EmptyTool>;
  return <div className="workbench" aria-busy={running}>
    <section className="panel" aria-label="Antrean berkas">
      <h2>{items.length} dari {MAX_BATCH_FILES} berkas</h2>
      <ul className="list">{items.map((item) => <li key={item.id}>
        <FileSheet name={item.file.name} />
        <div className="file__text"><strong title={item.file.name}>{item.file.name}</strong><small>{detail(item)}</small>
          {item.status === "processing" && <Progress small value={item.progress ?? null} label={`Kompresi ${item.file.name}`} />}</div>
        {icon[item.status]}
        {!running && item.status !== "done" && <button type="button" className="icon-btn" aria-label={`Hapus ${item.file.name} dari daftar`} onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}><X size={19} aria-hidden="true" /></button>}
      </li>)}</ul>
      {!running && items.length < MAX_BATCH_FILES && <Dropzone compact title="Tambah berkas" accept={ACCEPT} guest={false} allowLargePptx multiple onFiles={add} />}
    </section>
    <div className="panel stack">
      <div role="status"><h2>{summary.done} selesai</h2><p className="muted">{summary.processing} diproses, {summary.waiting} menunggu, {summary.failed} gagal</p></div>
      <p className="hint">Berkas diproses satu per satu. Hasilnya juga masuk ke riwayat Anda.</p>
      <ErrorText>{error}</ErrorText>
      <div className="action-bar">
        {(running || summary.waiting > 0) && <button type="button" className="btn btn--lg btn--block" disabled={running} aria-busy={running} onClick={() => void start()}>{running ? <><span className="spinner" aria-hidden="true" />Memproses antrean…</> : `Kompres ${summary.waiting} berkas`}</button>}
        {!running && summary.done > 0 && <button type="button" className={`btn btn--lg btn--block${summary.waiting ? " btn--soft" : ""}`} disabled={downloading} onClick={() => void downloadAll()}><Download size={20} aria-hidden="true" />{downloading ? "Menyiapkan ZIP…" : "Unduh yang selesai (ZIP)"}</button>}
      </div>
      <button type="button" className="btn btn--soft btn--block" disabled={running} onClick={clear}>Kosongkan daftar</button>
    </div>
    <ResultDialog open={finished} kind={summary.done ? "done" : "failed"} title={summary.done ? `${summary.done} berkas selesai` : "Berkas belum bisa dikompres"} onClose={() => setFinished(false)} actions={<>
      <button type="button" className={`btn${summary.done ? " btn--soft" : ""}`} data-modal-autofocus={summary.done ? undefined : true} onClick={() => setFinished(false)}>Lihat daftar</button>
      {summary.done > 0 && <button type="button" className="btn" data-modal-autofocus disabled={downloading} onClick={() => { setFinished(false); void downloadAll(); }}>Unduh ZIP</button>}
    </>}><p>{summary.failed ? `${summary.failed} berkas gagal. Alasannya ada di daftar.` : "Semua hasilnya juga masuk ke riwayat Anda."}</p></ResultDialog>
  </div>;
}
