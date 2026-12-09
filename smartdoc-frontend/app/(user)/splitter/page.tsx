"use client";

import SplitterPreview from "@/components/tools/splitter/SplitterPreview";

import SplitterOptions from "@/components/tools/splitter/SplitterOptions";

import { useToolProcess } from "@/hooks/useToolProcess";

import { ToolHeader, ToolPage, ToolResultHeader, ToolStack } from "@/components/tools/ToolLayout";
import styles from "@/components/tools/tools.module.css";

import ToolResultAvailability from "@/components/ToolResultAvailability";
import Modal from "@/components/ui/Modal";

import DownloadLink from "@/components/DownloadLink";

import FeatureGuideModal, { GuideButton } from "@/components/FeatureGuideModal";
import FileUpload from "@/components/FileUpload";
import ProcessingModal from "@/components/ProcessingModal";
import ProcessRecovery from "@/components/ProcessRecovery";
import { showToast } from "@/components/Toast";
import { useRequestVersion } from "@/hooks/useRequestVersion";
import { DocumentInfo, getDownloadUrl, getSplitDocumentInfo, splitDocument } from "@/lib/api";
import { Loader2,
  Archive,
  BookOpen,
  Download,
  RotateCcw,
  X
} from "lucide-react";
import { useMemo, useState } from "react";

type SplitMode = "extract_range" | "fixed_interval" | "all_single";

// Parse range expression like "1-3, 5" into set of numbers {1, 2, 3, 5}
function parseRangeToSet(rangeStr: string, maxPages: number): Set<number> {
  const set = new Set<number>();
  const parts = rangeStr.split(",");
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.includes("-")) {
      const [startStr, endStr] = trimmed.split("-");
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (!isNaN(start) && !isNaN(end)) {
        for (
          let i = Math.max(1, Math.min(start, end));
          i <= Math.min(maxPages, Math.max(start, end));
          i++
        ) {
          set.add(i);
        }
      }
    } else {
      const p = parseInt(trimmed, 10);
      if (!isNaN(p) && p >= 1 && p <= maxPages) {
        set.add(p);
      }
    }
  }
  return set;
}

// Convert set of numbers {1, 2, 3, 5, 8, 9, 10} to range string "1-3, 5, 8-10"
function setToRangeString(set: Set<number>): string {
  const sorted = Array.from(set).sort((a, b) => a - b);
  if (sorted.length === 0) return "";
  const ranges: string[] = [];
  let start = sorted[0];
  let end = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) {
      end = sorted[i];
    } else {
      ranges.push(start === end ? `${start}` : `${start}-${end}`);
      start = sorted[i];
      end = sorted[i];
    }
  }
  ranges.push(start === end ? `${start}` : `${start}-${end}`);
  return ranges.join(", ");
}

export default function SplitterPage() {
  const [file, setFile] = useState<File | null>(null);
  const [docInfo, setDocInfo] = useState<DocumentInfo | null>(null);
  const [fetchingInfo, setFetchingInfo] = useState(false);

  const [splitMode, setSplitMode] = useState<SplitMode>("extract_range");
  const [rangeExpression, setRangeExpression] = useState("1-3");
  const [chunkSize, setChunkSize] = useState<number>(2);
  const [outputFormat, setOutputFormat] = useState<"pdf" | "docx">("pdf");

  const [isFileLoading, setIsFileLoading] = useState(false);

  // Modal zoom for inspecting a page thumbnail
  const [zoomPage, setZoomPage] = useState<{ index: number; src: string } | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  const process = useToolProcess({
    successMessage: "Pemisahan dokumen berhasil selesai!",
  });
  const { jobId, documentId: documentId, doneJob, loading: isSubmitting, error: submitError, setError: setSubmitError,
    job, isPolling, pollError, elapsedSeconds, retry: retryPolling, activeJob, uncertain } = process;

  const isDone = doneJob?.status === "done";

  // Selected pages set in extract_range mode
  const selectedPages = useMemo(() => {
    if (!docInfo || splitMode !== "extract_range") return new Set<number>();
    return parseRangeToSet(rangeExpression, docInfo.total_pages);
  }, [rangeExpression, docInfo, splitMode]);

  // Handle file select and fetch total pages + thumbnails
  const infoVersionRef = useRequestVersion();
  const handleFileSelect = async (f: File) => {
    const version = ++infoVersionRef.current;
    setFile(f);
    process.reset();

    setSubmitError(null);
    setDocInfo(null);

    setFetchingInfo(true);
    const res = await getSplitDocumentInfo(f);
    if (version !== infoVersionRef.current) return false;
    setFetchingInfo(false);

    if (res.success && res.data) {
      setDocInfo(res.data);
      if (res.data.total_pages > 1) {
        setRangeExpression(`1-${Math.min(3, res.data.total_pages)}`);
      } else {
        setRangeExpression("1");
      }
    } else {
      setSubmitError(res.error || "Gagal membaca struktur halaman dokumen.");
      showToast("warning", "Tidak dapat membuat pratinjau thumbnail halaman otomatis.", "Info Dokumen");
    }
    return { preview: res.success ? res.data : null };
  };

  // Toggle page selection on thumbnail click
  const togglePageSelection = (pageNum: number) => {
    if (jobId || !docInfo || splitMode !== "extract_range") return;
    const currentSet = new Set(selectedPages);
    if (currentSet.has(pageNum)) {
      currentSet.delete(pageNum);
    } else {
      currentSet.add(pageNum);
    }
    setRangeExpression(setToRangeString(currentSet));
  };

  // Select all / Deselect all
  const selectAllPages = () => {
    if (!docInfo) return;
    const set = new Set<number>();
    for (let i = 1; i <= docInfo.total_pages; i++) set.add(i);
    setRangeExpression(setToRangeString(set));
  };

  const clearPageSelection = () => {
    setRangeExpression("");
  };

  const handleProcess = async () => {
    if (!file) return;
    if (splitMode === "extract_range" && !rangeExpression.trim()) {
      setSubmitError("Pilih minimal satu halaman pada pratinjau atau isi rentang halaman.");
      return;
    }
    await process.start(() => splitDocument({
      file, splitMode,
      rangeExpression: splitMode === "extract_range" ? rangeExpression.trim() : undefined,
      chunkSize: splitMode === "fixed_interval" ? chunkSize : undefined,
      outputFormat: splitMode === "extract_range" ? outputFormat : undefined
    }));
  };

  const handleReset = () => {
    infoVersionRef.current++;
    setFetchingInfo(false);
    process.reset();
    setFile(null);
    setDocInfo(null);

    setSubmitError(null);
    setRangeExpression("1-3");
    setChunkSize(2);
  };

  return (
    <ToolPage>
      {/* Header */}
      <ToolHeader title="Pisah halaman" description="Ambil halaman pilihan atau pisahkan dokumen menjadi beberapa berkas." actions={<GuideButton onClick={() => setShowGuide(true)} />} />
      <ToolResultAvailability documentId={documentId} done={isDone} />
      {uncertain && <ProcessRecovery />}

      {/* Main Grid: Left Configuration & Right Document Preview */}
      <div className={["grid-2", styles.alignStart].join(" ")}>
        {/* =========================================================================
            LEFT COLUMN: Controls, Upload, and Mode Selection
            ========================================================================= */}
        <ToolStack gap={20}>
          {/* Step 1: File Upload */}
          <ToolStack className="card" gap={16}>
            <div className={styles.rowBetween}>
              <h3 className={styles.title15}>
                1. Unggah Berkas
              </h3>
              {docInfo && (
                <span className={["badge badge-done", styles.text11].join(" ")}>
                  <BookOpen size={12} /> {docInfo.total_pages} Halaman Terdeteksi
                </span>
              )}
            </div>

            <FileUpload
              accept=".pdf,.docx"
              maxSizeMB={50}
              onFileSelected={handleFileSelect}
              onFileClear={handleReset}
              onLoadingChange={setIsFileLoading}
              disabled={isSubmitting || !!jobId || activeJob || uncertain}
            />

            {fetchingInfo && (
              <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "var(--text-body-sm)", color: "var(--color-graphite)" }}>
                <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Membuat pratinjau halaman visual...
              </div>
            )}
          </ToolStack>

          {/* Step 2: Split Mode Options */}
          {file && (
            <SplitterOptions
              isFileLoading={isFileLoading}
              jobId={jobId}
              setSplitMode={setSplitMode}
              splitMode={splitMode}
              activeJob={activeJob}
              uncertain={uncertain}
              rangeExpression={rangeExpression}
              setRangeExpression={setRangeExpression}
              selectedPages={selectedPages}
              outputFormat={outputFormat}
              setOutputFormat={setOutputFormat}
              docInfo={docInfo}
              chunkSize={chunkSize}
              setChunkSize={setChunkSize}
              submitError={submitError}
              handleProcess={handleProcess}
              isSubmitting={isSubmitting}
            />
          )}

          {/* Result Box on Left Column */}
          {isDone && documentId && (
            <div className="result-panel animate-fade-in">
              <ToolResultHeader title="Pemisahan Selesai!" description={<>{splitMode === "extract_range"
                ? `Halaman berhasil diekstrak ke format ${outputFormat.toUpperCase()}`
                : "Seluruh potongan berkas telah dikemas ke dalam arsip ZIP"}</>} />

              <div className={styles.resultActions}>
                <DownloadLink href={getDownloadUrl(documentId)} download className={["btn btn-primary btn-lg", styles.grow].join(" ")}>{splitMode === "extract_range" ? <Download size={16} /> : <Archive size={16} />}
                  {splitMode === "extract_range" ? "Unduh Hasil Ekstrak" : "Unduh Paket ZIP"}</DownloadLink>
                <button className={["btn btn-secondary btn-lg", styles.grow].join(" ")} onClick={handleReset}>
                  <RotateCcw size={15} /> Pisahkan Berkas Lain
                </button>
              </div>
            </div>
          )}
        </ToolStack>

        {/* =========================================================================
            RIGHT COLUMN: Document Page Preview Gallery
            ========================================================================= */}
        <SplitterPreview
          fetchingInfo={fetchingInfo}
          isFileLoading={isFileLoading}
          docInfo={docInfo}
          splitMode={splitMode}
          selectAllPages={selectAllPages}
          jobId={jobId}
          activeJob={activeJob}
          uncertain={uncertain}
          clearPageSelection={clearPageSelection}
          file={file}
          selectedPages={selectedPages}
          chunkSize={chunkSize}
          togglePageSelection={togglePageSelection}
          setZoomPage={setZoomPage}
        />
      </div>

      {/* Zoom Inspect Modal */}
      {zoomPage && (
        <Modal open onClose={() => setZoomPage(null)} aria-label={`Pratinjau halaman ${zoomPage.index}`}
          style={{
            position: "fixed",
            inset: 0,
            background: "var(--color-backdrop-strong)",
            backdropFilter: "blur(3px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "var(--color-canvas-white)",
              borderRadius: "var(--radius-cards)",
              padding: "var(--card-padding)",
              maxWidth: "600px",
              width: "100%",
              maxHeight: "90vh",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              boxShadow: "none",
            }}
          >
            <div className={styles.rowBetween}>
              <span className={styles.title15}>
                Pratinjau: Halaman {zoomPage.index}
              </span>
              <button data-modal-autofocus aria-label="Tutup pratinjau halaman" onClick={() => setZoomPage(null)} style={{ color: "var(--color-graphite)", padding: "4px" }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ flex: 1, overflowY: "auto", display: "flex", justifyContent: "center", background: "var(--color-canvas-white)", padding: "12px", borderRadius: "var(--radius-inputs)" }}>
              <img
                src={zoomPage.src}
                alt={`Halaman ${zoomPage.index}`}
                style={{ maxWidth: "100%", maxHeight: "70vh", objectFit: "contain", boxShadow: "none" }}
              />
            </div>
          </div>
        </Modal>
      )}
      {/* Processing Modal Overlay */}
      <ProcessingModal
        isOpen={isSubmitting || isPolling || Boolean((pollError || submitError) && jobId && !isDone)}
        title="Sedang Memisahkan Dokumen"
        subtitle="Mohon tunggu sebentar, sistem sedang memproses pemotongan halaman dokumen Anda."
        filename={file?.name}
        targetFormat={outputFormat.toUpperCase()}
        job={jobId ? job : null}
        isPolling={isPolling}
        error={pollError || submitError}
        elapsedSeconds={elapsedSeconds}
        jobId={jobId}
        onRefresh={retryPolling}
        onRetry={handleProcess}
        onClose={() => { process.reset(); }}
      />

      <FeatureGuideModal
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
        feature="splitter"
      />
    </ToolPage>
  );
}
