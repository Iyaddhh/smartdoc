"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { FileText, RotateCw, Undo2 } from "lucide-react";
import Image from "next/image";
import FileUpload from "@/components/FileUpload";
import GuestPrivacyNote from "@/components/GuestPrivacyNote";
import { GuestToolResult, type GuestResult } from "@/components/GuestToolForm";
import ProcessingModal from "@/components/ProcessingModal";
import SortableList from "@/components/SortableList";
import { previewGuestFile, type GuestPreview } from "@/lib/guest-api";
import { GUEST_MAX_DOC_MB, validateUpload } from "@/lib/file-validation";
import { isCompletedFile } from "@/lib/success-feedback";
import styles from "./guest-pdf-tools.module.css";

type PageItem = { number: number; rotation: number };
type Tool = "organizer" | "page_numbers";
const positions = {
  "top-left": "Atas kiri", "top-center": "Atas tengah", "top-right": "Atas kanan",
  "bottom-left": "Bawah kiri", "bottom-center": "Bawah tengah", "bottom-right": "Bawah kanan",
};

export default function GuestPdfToolsForm({ tool }: { tool: Tool }) {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [preview, setPreview] = useState<GuestPreview | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [validating, setValidating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const [start, setStart] = useState("1");
  const [position, setPosition] = useState("bottom-center");
  const [result, setResult] = useState<GuestResult | null>(null);
  const [uploadKey, setUploadKey] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const version = useRef(0);
  const selectionVersion = useRef(0);
  const submitting = useRef(false);
  const unknownRequest = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const locked = busy || validating;
  const validStart = /^\d+$/.test(start) && Number(start) >= 1 && Number(start) <= 999999;
  const title = tool === "organizer" ? "Atur halaman PDF" : "Nomor halaman";

  useEffect(() => () => { version.current++; selectionVersion.current++; controller.current?.abort(); }, []);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);
  useEffect(() => {
    if (!busy) return;
    const timer = window.setInterval(() => setElapsed(value => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [busy]);

  async function loadPreview(next: File, selectedVersion: number) {
    setPreviewLoading(true);
    setPreviewError("");
    const response = await previewGuestFile(next);
    if (selectedVersion !== version.current) return;
    setPreviewLoading(false);
    if (!response.data || !Number.isInteger(response.data.total_pages) || response.data.total_pages < 1) {
      setPreviewError(response.error || "Pratinjau halaman belum tersedia. Coba ulang sebelum memproses.");
      return;
    }
    setPreview(response.data);
    setPages(Array.from({ length: response.data.total_pages }, (_, index) => ({ number: index + 1, rotation: 0 })));
  }

  async function selectFile(next: File) {
    const attempt = ++selectionVersion.current;
    setValidating(true);
    setError("");
    try {
      const check = await validateUpload(next, { accept: ".pdf", maxSizeMB: GUEST_MAX_DOC_MB, guest: true });
      if (attempt !== selectionVersion.current) return false;
      if (!check.valid) { setError(check.error || "Berkas PDF tidak valid."); return false; }
      const selectedVersion = ++version.current;
      setFile(next);
      setPreview(null);
      setPages([]);
      setResult(null);
      void loadPreview(next, selectedVersion);
      return true;
    } catch {
      if (attempt === selectionVersion.current) setError("Berkas PDF tidak dapat dibaca. Coba pilih ulang.");
      return false;
    } finally {
      if (attempt === selectionVersion.current) setValidating(false);
    }
  }

  function reset() {
    version.current++;
    selectionVersion.current++;
    unknownRequest.current = false;
    setUncertain(false);
    setFile(null);
    setPreview(null);
    setPages([]);
    setPreviewLoading(false);
    setPreviewError("");
    setError("");
    setResult(null);
    setValidating(false);
    setUploadKey(value => value + 1);
  }

  function rotate(number?: number) {
    if (locked) return;
    setPages(current => current.map(page => number === undefined || page.number === number ? { ...page, rotation: (page.rotation + 90) % 360 } : page));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || unknownRequest.current || locked || !file || !preview || !pages.length || (tool === "page_numbers" && !validStart)) return;
    submitting.current = true;
    setBusy(true);
    setElapsed(0);
    setError("");
    const abort = new AbortController();
    controller.current = abort;
    let outcomeUnknown = true;
    try {
      const body = new FormData();
      body.append("files", file);
      if (tool === "organizer") {
        body.append("page_order", JSON.stringify(pages.map(page => page.number)));
        body.append("page_rotations", JSON.stringify(pages.map(page => page.rotation)));
      } else {
        body.append("number_start", start);
        body.append("number_position", position);
      }
      const response = await fetch(`/api/guest/${tool}`, { method: "POST", body, credentials: "omit", cache: "no-store", signal: abort.signal });
      if (!response.ok) {
        outcomeUnknown = response.status >= 500;
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.message || (typeof payload?.detail === "string" ? payload.detail : "Berkas gagal diproses. Periksa pengaturan."));
      }
      const blob = await response.blob();
      if (abort.signal.aborted) return;
      if (!isCompletedFile(response, blob)) throw new Error("Respons hasil belum valid.");
      outcomeUnknown = false;
      const name = tool === "organizer" ? "halaman-diatur.pdf" : "nomor-halaman.pdf";
      setResult({ name, type: "application/pdf", size: blob.size, inputSize: file.size, blob, url: URL.createObjectURL(blob), passwordProtected: false });
    } catch (failure) {
      if (!abort.signal.aborted) {
        unknownRequest.current = outcomeUnknown;
        setUncertain(outcomeUnknown);
        setError(outcomeUnknown ? "Status permintaan belum dapat dipastikan; proses mungkin masih berjalan. Tunggu sebelum mengosongkan form untuk pekerjaan baru." : failure instanceof Error ? failure.message : "Permintaan gagal.");
      }
    } finally {
      submitting.current = false;
      if (!abort.signal.aborted) setBusy(false);
    }
  }

  return <div className="guest-tool-workbench">
    {result ? <GuestToolResult result={result} onReset={reset} /> : <form onSubmit={submit} className="guest-tool-form" aria-label={`${title} tanpa login`} aria-busy={locked}>
      <fieldset disabled={locked} className="guest-tool-controls">
        <section className="card guest-tool-section">
          <h2>1. Unggah PDF</h2>
          <FileUpload key={uploadKey} accept=".pdf" maxSizeMB={GUEST_MAX_DOC_MB} guest disabled={locked} label="Unggah PDF" previewFile={previewGuestFile} onFileSelected={selectFile} onFileClear={reset} />
          <GuestPrivacyNote />
        </section>
        {file && <section className="card guest-tool-section">
          <h2>2. {title}</h2>
          <div className="guest-tool-actions"><button type="button" className="btn btn-secondary" onClick={reset}>Ganti PDF</button></div>
          {previewLoading && <p role="status">Menyiapkan halaman…</p>}
          {previewError && <div><p className="guest-error" role="alert">{previewError}</p><button type="button" className="btn btn-secondary" onClick={() => void loadPreview(file, version.current)}>Coba ulang pratinjau</button></div>}
          {preview && (tool === "organizer" ? <>
            <div className="guest-tool-actions">
              <button type="button" className="btn btn-secondary" onClick={() => rotate()}><RotateCw size={16} aria-hidden="true" />Putar semua 90°</button>
              <button type="button" className="btn btn-secondary" onClick={() => setPages(Array.from({ length: preview.total_pages }, (_, index) => ({ number: index + 1, rotation: 0 })))}><Undo2 size={16} aria-hidden="true" />Reset susunan & rotasi</button>
            </div>
            <p className="guest-help">Seluruh {pages.length} halaman tetap disertakan. Nomor asal membantu memeriksa urutan hasil.</p>
            <SortableList files={pages} disabled={locked} label="Urutan halaman PDF" onReorder={setPages} getKey={page => String(page.number)} getLabel={page => `halaman ${page.number}`}
              renderItem={page => <div className={styles.page}>
                <div className={styles.thumbnail}>{preview.thumbnails[page.number - 1] ? <Image src={preview.thumbnails[page.number - 1]} alt={`Pratinjau halaman ${page.number}`} width={44} height={56} unoptimized style={{ transform: `rotate(${page.rotation}deg) scale(${page.rotation % 180 ? 0.75 : 1})` }} /> : <FileText size={24} aria-hidden="true" />}</div>
                <span>Halaman {page.number}<small>Rotasi tambahan {page.rotation}°</small></span>
              </div>}
              renderActions={page => <button type="button" className={styles.rotate} disabled={locked} aria-label={`Putar halaman ${page.number} 90°`} onClick={() => rotate(page.number)}><RotateCw size={18} aria-hidden="true" /></button>} />
          </> : <>
            <label>Posisi nomor<select name="number_position" value={position} onChange={event => setPosition(event.target.value)}>{Object.entries(positions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>Nomor awal<input name="number_start" type="number" min="1" max="999999" step="1" required value={start} onChange={event => setStart(event.target.value)} aria-invalid={!validStart} aria-describedby="number-start-help" /></label>
            <p id="number-start-help" className="guest-help">{validStart ? `Urutan hasil: ${Number(start)} sampai ${Number(start) + preview.total_pages - 1} (${preview.total_pages} halaman).` : "Masukkan bilangan bulat 1–999999."}</p>
            <p className="guest-help">Nomor ditambahkan pada setiap halaman dan dapat menimpa isi di posisi terpilih. Tinjau hasil sebelum digunakan.</p>
          </>)}
        </section>}
        <button type="submit" className="btn btn-primary" disabled={uncertain || !file || !preview || previewLoading || (tool === "page_numbers" && !validStart)}>Proses {title.toLowerCase()}</button>
        {uncertain && <button type="button" className="btn btn-secondary" onClick={reset}>Kosongkan form untuk pekerjaan baru</button>}
      </fieldset>
      {error && <p className="guest-error" role="alert">{error}</p>}
      <p role="status">{validating ? "Memeriksa PDF…" : ""}</p>
    </form>}
    <ProcessingModal isOpen={busy} title={`Memproses ${title.toLowerCase()}`} filename={file?.name} job={null} isPolling={busy} elapsedSeconds={elapsed} />
  </div>;
}
