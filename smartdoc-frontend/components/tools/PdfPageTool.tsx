"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { FileText, RotateCw, Undo2 } from "lucide-react";
import FileUpload from "@/components/FileUpload";
import SortableList from "@/components/SortableList";
import ProcessingModal from "@/components/ProcessingModal";
import ProcessRecovery from "@/components/ProcessRecovery";
import DownloadLink from "@/components/DownloadLink";
import ToolResultAvailability from "@/components/ToolResultAvailability";
import SourceResultCard, { useSourceResult } from "@/components/tools/SourceResultCard";
import GuestToolBadges from "@/components/GuestToolBadges";
import { useToolProcess } from "@/hooks/useToolProcess";
import { useRequestVersion } from "@/hooks/useRequestVersion";
import { getPdfPageInfo, pdfSource, processPdfPages, type PdfPageTool as Tool } from "@/lib/api/pdf-pages";
import { getDownloadUrl } from "@/lib/api/documents";
import type { ApiResponse, DocumentInfo } from "@/lib/api/types";
import { MAX_DOC_MB } from "@/lib/file-validation";
import { formatBytes } from "@/lib/format";
import { ToolHeader, ToolPage, ToolResultHeader } from "./ToolLayout";
import styles from "@/components/guest-pdf-tools.module.css";

type Page = { number: number; rotation: number };
const positions = { "top-left": "Atas kiri", "top-center": "Atas tengah", "top-right": "Atas kanan", "bottom-left": "Bawah kiri", "bottom-center": "Bawah tengah", "bottom-right": "Bawah kanan" };

export default function PdfPageTool({ tool, initialSourceId = null, onBusyChange }: {
  tool: Tool; initialSourceId?: string | null; onBusyChange?: (busy: boolean) => void;
}) {
  const [sourceId, setSourceId] = useState<string | null>(initialSourceId);
  const [sourceState, retrySource] = useSourceResult(sourceId);
  const title = tool === "organizer" ? "Atur halaman PDF" : "Nomor halaman";
  const process = useToolProcess({ successMessage: `${title} berhasil diproses.` });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<DocumentInfo | null>(null);
  const [previewLoading, setPreviewLoading] = useState(Boolean(initialSourceId));
  const [previewError, setPreviewError] = useState("");
  const [pages, setPages] = useState<Page[]>([]);
  const [start, setStart] = useState("1");
  const [position, setPosition] = useState("bottom-center");
  const [uploadKey, setUploadKey] = useState(0);
  const [uploadLoading, setUploadLoading] = useState(false);
  const versionRef = useRequestVersion();
  const pending = process.loading || process.activeJob;
  const locked = pending || process.uncertain || uploadLoading;
  const validStart = /^\d+$/.test(start) && Number(start) >= 1 && Number(start) <= 999999;
  const input = sourceId || file;
  const name = sourceState.status === "ready" ? sourceState.document.custom_name || undefined : file?.name;

  const acceptPreview = useCallback((response: ApiResponse<DocumentInfo>) => {
    setPreviewLoading(false);
    if (response.success && response.data && response.data.total_pages > 0) {
      setPreview(response.data);
      setPages(Array.from({ length: response.data.total_pages }, (_, i) => ({ number: i + 1, rotation: 0 })));
    } else setPreviewError(response.error || response.message || "Pratinjau PDF belum tersedia.");
  }, []);

  async function loadPreview(input: File | string) {
    const attempt = ++versionRef.current;
    const response = await getPdfPageInfo(tool, input);
    if (attempt === versionRef.current) acceptPreview(response);
    return response;
  }

  function beginPreview(input: File | string) {
    setPreviewLoading(true); setPreviewError(""); setPreview(null); setPages([]);
    return loadPreview(input);
  }

  useEffect(() => {
    if (!sourceId) return;
    const attempt = ++versionRef.current;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = (retry: boolean) => void getPdfPageInfo(tool, sourceId).then(response => {
      if (attempt !== versionRef.current) return;
      // The single preview slot can be briefly busy (e.g. a previous page); retry once before showing an error.
      if (retry && response.httpStatus === 429) { timer = setTimeout(() => load(false), 1500); return; }
      acceptPreview(response);
    });
    load(true);
    return () => { if (timer) clearTimeout(timer); };
  }, [sourceId, tool, versionRef, acceptPreview]);
  useEffect(() => { onBusyChange?.(locked); return () => onBusyChange?.(false); }, [locked, onBusyChange]);

  function reset() {
    if (!process.reset()) return;
    versionRef.current++; setFile(null); setPreview(null); setPages([]); setPreviewError("");
    setUploadKey(key => key + 1);
    if (sourceId) void beginPreview(sourceId);
  }
  function clearSource() {
    if (locked) return;
    versionRef.current++; setSourceId(null); setPreview(null); setPages([]); setPreviewError(""); setPreviewLoading(false);
  }
  function rotate(number?: number) {
    setPages(current => current.map(page => number === undefined || page.number === number ? { ...page, rotation: (page.rotation + 90) % 360 } : page));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked || !input || !preview || previewLoading || !pages.length || (tool === "page_numbers" && !validStart)) return;
    const body = pdfSource(input);
    if (tool === "organizer") {
      body.set("page_order", JSON.stringify(pages.map(page => page.number)));
      body.set("page_rotations", JSON.stringify(pages.map(page => page.rotation)));
    } else { body.set("number_start", start); body.set("number_position", position); }
    await process.start(() => processPdfPages(tool, body));
  }

  const contents = <>
    <GuestToolBadges tool={tool} />
    {process.doneJob && process.documentId ? <section className="card workspace-form">
      <ToolResultHeader title="PDF selesai diproses" description={`Ukuran hasil: ${formatBytes(process.doneJob.output_size || 0)}`} />
      <ToolResultAvailability documentId={process.documentId} done />
      <div className="workspace-actions"><DownloadLink className="ui-button ui-button--primary" href={getDownloadUrl(process.documentId)}>Unduh PDF</DownloadLink><button type="button" className="ui-button" onClick={reset}>Proses PDF lagi</button></div>
    </section> : <form className="workspace-form" onSubmit={submit} aria-label={title} aria-busy={locked || previewLoading}>
      <fieldset disabled={locked} className="document-tool-fields">
        {sourceId ? <SourceResultCard state={sourceState} onRetry={() => { retrySource(); void beginPreview(sourceId); }} onClear={clearSource} disabled={locked} /> : <FileUpload key={uploadKey} accept=".pdf" maxSizeMB={MAX_DOC_MB} label="Unggah PDF" disabled={locked || previewLoading} onLoadingChange={setUploadLoading} onFileClear={reset} onFileSelected={async next => {
          if (!process.reset()) return false;
          setFile(next);
          const response = await beginPreview(next);
          return { preview: response.success ? response.data : null };
        }} />}
        {previewLoading && <p role="status">Menyiapkan halaman…</p>}
        {previewError && <div><p role="alert" className="guest-error">{previewError}</p><button type="button" className="ui-button" onClick={() => input && void beginPreview(input)}>Coba ulang pratinjau</button></div>}
        {preview && (tool === "organizer" ? <>
          <div className="workspace-actions"><button type="button" className="ui-button" onClick={() => rotate()}><RotateCw size={16} aria-hidden="true" />Putar semua 90°</button><button type="button" className="ui-button" onClick={() => setPages(Array.from({ length: preview.total_pages }, (_, i) => ({ number: i + 1, rotation: 0 })))}><Undo2 size={16} aria-hidden="true" />Reset susunan & rotasi</button></div>
          <p className="field-hint">Seluruh {pages.length} halaman tetap disertakan. Seret atau gunakan tombol urutan untuk menyusun halaman.</p>
          <SortableList files={pages} disabled={locked} label="Urutan halaman PDF" getKey={page => String(page.number)} getLabel={page => `halaman ${page.number}`} onReorder={setPages}
            renderItem={page => <div className={styles.page}><div className={styles.thumbnail}>{preview.thumbnails?.[page.number - 1] ? <Image src={preview.thumbnails[page.number - 1]} alt={`Pratinjau halaman ${page.number}`} width={44} height={56} unoptimized style={{ transform: `rotate(${page.rotation}deg) scale(${page.rotation % 180 ? 0.75 : 1})` }} /> : <FileText size={24} aria-hidden="true" />}</div><span>Halaman {page.number}<small>Rotasi tambahan {page.rotation}°</small></span></div>}
            renderActions={page => <button type="button" className={styles.rotate} disabled={locked} aria-label={`Putar halaman ${page.number} 90°`} onClick={() => rotate(page.number)}><RotateCw size={18} aria-hidden="true" /></button>} />
        </> : <>
          <label>Posisi nomor<select name="number_position" value={position} onChange={event => setPosition(event.target.value)}>{Object.entries(positions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Nomor awal<input name="number_start" type="number" min="1" max="999999" step="1" required value={start} onChange={event => setStart(event.target.value)} aria-invalid={!validStart} aria-describedby="pdf-number-help" /></label>
          <p id="pdf-number-help" className="field-hint">{validStart ? `Urutan hasil: ${Number(start)} sampai ${Number(start) + preview.total_pages - 1} (${preview.total_pages} halaman).` : "Masukkan bilangan bulat 1–999999."}</p>
          <p className="field-hint">Nomor dicetak di dalam setiap halaman PDF dan dapat menimpa isi pada posisi terpilih. Tinjau hasil sebelum digunakan.</p>
        </>)}
        <button type="submit" className="ui-button ui-button--primary" disabled={!preview || previewLoading || !input || (tool === "page_numbers" && !validStart)}>Proses {title.toLowerCase()}</button>
      </fieldset>
    </form>}
    {(process.error || process.pollError || process.job?.status === "failed") && <p role="alert" className="guest-error">{process.error || process.pollError || process.job?.error || "Proses PDF gagal. Periksa berkas dan coba lagi."}</p>}
    {(process.uncertain || (process.pollError && process.job?.status !== "failed")) && <ProcessRecovery onRefresh={process.jobId ? process.retry : undefined} />}
    <ProcessingModal isOpen={pending && !process.pollError} title={`Memproses ${title.toLowerCase()}`} filename={name} job={process.job} isPolling={process.isPolling} elapsedSeconds={process.elapsedSeconds} />
  </>;
  return <ToolPage><ToolHeader title={title} description={tool === "organizer" ? "Susun ulang dan putar halaman PDF tanpa menghapus isi dokumen." : "Cetak nomor berurutan langsung di dalam halaman PDF."} />{contents}</ToolPage>;
}
