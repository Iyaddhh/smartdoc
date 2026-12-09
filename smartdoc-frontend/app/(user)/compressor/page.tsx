"use client";

import { useToolProcess } from "@/hooks/useToolProcess";

import { ToolHeader, ToolPage, ToolResultHeader, ToolStack } from "@/components/tools/ToolLayout";
import styles from "@/components/tools/tools.module.css";

import ToolResultAvailability from "@/components/ToolResultAvailability";

import { MAX_PPTX_MB } from "@/lib/file-validation";
import { formatBytes } from "@/lib/format";

import DownloadLink from "@/components/DownloadLink";

import FeatureGuideModal, { GuideButton } from "@/components/FeatureGuideModal";
import FileUpload from "@/components/FileUpload";
import ProcessingModal from "@/components/ProcessingModal";
import ProcessRecovery from "@/components/ProcessRecovery";
import { compressFile, getDownloadUrl } from "@/lib/api";
import { Loader2, AlertCircle, ArrowRight, Download, Minimize2, RefreshCw } from "lucide-react";
import { use, useState } from "react";
import SourceResultCard, { useSourceResult } from "@/components/tools/SourceResultCard";
import BatchCompress from "@/components/tools/compressor/BatchCompress";
import { readSourceParam } from "@/lib/result-chain";

export default function CompressorPage({ searchParams }: { searchParams: Promise<{ source?: string | string[] }> }) {
  const initialSource = readSourceParam(use(searchParams).source);
  const [sourceId, setSourceId] = useState<string | null>(initialSource);
  const [sourceState, retrySource] = useSourceResult(sourceId);
  const sourceReady = Boolean(sourceId) && sourceState.status === "ready";
  const sourceName = sourceState.status === "ready" ? sourceState.document.custom_name || undefined : undefined;
  const [mode, setMode] = useState<"single" | "batch">("single");
  const [file, setFile] = useState<File | null>(null);
  const [originalSize, setOriginalSize] = useState<number>(0);
  const [isFileLoading, setIsFileLoading] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const process = useToolProcess({
    successMessage: "Hasil kompresi siap diunduh.",
  });
  const { jobId, documentId: docId, doneJob, loading: loading, error: errorMsg, setError: setErrorMsg,
    job, isPolling, pollError, elapsedSeconds, retry: retryPolling, activeJob, uncertain } = process;

  const handleProcess = async () => {
    if (!sourceReady && !file) return;
    const accepted = await process.start(() => compressFile(sourceReady ? null : file, sourceReady ? sourceId : null));
    if (accepted) setOriginalSize(accepted.original_size);
  };

  const resetAll = () => {
    process.reset();
    setFile(null);

    setErrorMsg(null);
  };

  const isDone = doneJob?.status === "done";
  const displayOutput = doneJob?.output_size ?? null;
  const savingsPct = originalSize > 0 && displayOutput !== null ? Math.round(((originalSize - displayOutput) / originalSize) * 100) : null;

  return (
    <ToolPage>
      {/* Header */}
      <ToolHeader title="Kompresi dokumen" description="Perkecil ukuran berkas agar lebih mudah disimpan dan dibagikan." actions={<GuideButton onClick={() => setShowGuide(true)} />} />
      <ToolResultAvailability documentId={docId} done={isDone} />
      {uncertain && <ProcessRecovery />}

      {isDone && docId ? (
        /* Result Panel View (When compression completed - hides other options) */
        <div
          className="card result-panel animate-fade-in"
          style={{
            maxWidth: "680px",
            margin: "0 auto",
            padding: "var(--card-padding)",
            width: "100%",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          <ToolResultHeader title="Kompresi Berhasil Dilakukan" description={<>Berkas hasil siap diunduh. Ukuran akhir bergantung pada isi dokumen.</>} appearance="square" />

          <div className="size-comparison">
            <div>
              <p className={styles.caption}>Ukuran Semula</p>
              <p className={styles.title15}>
                {formatBytes(originalSize || file?.size || 0)}
              </p>
            </div>
            <ArrowRight size={16} className="arrow" />
            <div>
              <p className={styles.caption}>Setelah Kompresi</p>
              <p className={styles.title15}>
                {displayOutput !== null ? formatBytes(displayOutput) : "Ukuran belum tersedia"}
              </p>
            </div>
            <div style={{ marginLeft: "auto" }}>
              <span className="badge badge-done" style={{ fontSize: "var(--text-body-sm)", padding: "4px 12px" }}>
                {savingsPct !== null ? `Hemat ${savingsPct}%` : "Selesai"}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginTop: "4px" }}>
            <DownloadLink
              href={getDownloadUrl(docId)}
              download
              className="btn btn-primary btn-lg"
              style={{ flex: "1 1 200px" }}
            >
              <Download size={18} /> Unduh Berkas Hasil
            </DownloadLink>
            <button
              className="btn btn-secondary btn-lg"
              onClick={resetAll}
              style={{ flex: "1 1 180px" }}
            >
              <RefreshCw size={16} /> Kompres File Lain
            </button>
          </div>
        </div>
      ) : (<>
        {!sourceId && <div className={styles.modeTabs} role="group" aria-label="Mode kompresi">
          <button type="button" className="ui-button" aria-pressed={mode === "single"} onClick={() => setMode("single")} disabled={loading || isPolling || activeJob}>Satu berkas</button>
          <button type="button" className="ui-button" aria-pressed={mode === "batch"} onClick={() => setMode("batch")} disabled={loading || isPolling || activeJob}>Banyak berkas</button>
        </div>}
        {mode === "batch" && !sourceId ? <BatchCompress /> :
        /* Form & Setup Grid (Before compression is finished) */
        <div className={["grid-2", styles.alignStart].join(" ")}>
          {/* Upload & Action */}
          <ToolStack gap={16}>
            <div className="card">
              <h3 className={styles.sectionTitle}>
                Pilih Dokumen yang Akan Dikompres
              </h3>
              {sourceId ? <SourceResultCard state={sourceState} onRetry={retrySource} onClear={() => { setSourceId(null); process.reset(); }} disabled={loading || isPolling || activeJob} /> : <FileUpload
                maxSizeMB={MAX_PPTX_MB}
                allowLargePptx
                accept=".pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png"
                label="Pilih atau Letakkan File"
                description="PDF, Word, Excel, PowerPoint, atau Gambar"
                onFileSelected={(f) => { setFile(f); process.reset(); setErrorMsg(null); }}
                onFileClear={resetAll}
                onLoadingChange={setIsFileLoading}
                disabled={isPolling || loading || activeJob || uncertain}
              />}
            </div>

            {/* Error Alert with Retry */}
            {errorMsg && (
              <ToolStack className="alert alert-error animate-fade-in" gap={8}>
                <div className={styles.rowStart8}>
                  <AlertCircle size={16} className={styles.alertIcon} />
                  <span>{errorMsg}</span>
                </div>
                <button
                  className={["btn btn-secondary btn-sm", styles.retryButton].join(" ")}
                  onClick={handleProcess}
                >
                  <RefreshCw size={13} /> Coba Lagi
                </button>
              </ToolStack>
            )}

            {/* Main Action Button with Loading state */}
            <button
              className={["btn btn-primary btn-lg", styles.fullWidth].join(" ")}
              onClick={handleProcess}
              disabled={(!file && !sourceReady) || loading || isPolling || isFileLoading || activeJob || uncertain}
            >
              {isFileLoading ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Menyiapkan Berkas...
                </>
              ) : loading ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Menyiapkan Kompresi...
                </>
              ) : isPolling ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Mengompresi Dokumen...
                </>
              ) : (
                <>
                  Kompres Sekarang <ArrowRight size={16} />
                </>
              )}
            </button>
          </ToolStack>

          {/* Info Column */}
          <div>
            <div className={["card", styles.dashedCard].join(" ")}>
              <div className={styles.sectionHeadingRow}>
                <Minimize2 size={18} className={styles.textMuted} />
                <h4 className={styles.title14}>
                  Optimasi Otomatis
                </h4>
              </div>
              <p className={styles.bodyDescription}>
                SmartDoc menerapkan algoritma downsampling gambar cerdas dan pembersihan metadata berlebih tanpa merusak keterbacaan teks dan layout dokumen.
              </p>
            </div>
          </div>
        </div>}
      </>)}

      {/* Processing Modal Overlay */}
      <ProcessingModal
        isOpen={loading || isPolling || Boolean(pollError && jobId)}
        title="Sedang Mengompresi Dokumen"
        subtitle="Mohon tunggu sebentar, algoritma sedang memadatkan ukuran dokumen Anda."
        filename={sourceName ?? file?.name}
        targetFormat={(sourceName ?? file?.name)?.split(".").pop()?.toUpperCase()}
        job={jobId ? job : null}
        isPolling={isPolling}
        error={pollError}
        elapsedSeconds={elapsedSeconds}
        jobId={jobId}
        onRefresh={retryPolling}
        onRetry={handleProcess}
        onClose={() => { process.reset(); }}
      />

      <FeatureGuideModal
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
        feature="compressor"
      />
    </ToolPage>
  );
}
