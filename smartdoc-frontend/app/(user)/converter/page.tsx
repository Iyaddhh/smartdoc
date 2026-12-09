"use client";

import ConverterFullscreen from "@/components/tools/converter/ConverterFullscreen";

import ConverterImageBatch from "@/components/tools/converter/ConverterImageBatch";

import ConverterResult from "@/components/tools/converter/ConverterResult";

import { useToolProcess } from "@/hooks/useToolProcess";

import { ToolHeader, ToolPage, ToolStack } from "@/components/tools/ToolLayout";
import styles from "@/components/tools/tools.module.css";

import ToolResultAvailability from "@/components/ToolResultAvailability";

import { getConversionFormats, type ConversionFormat as OutputFormat } from "@/lib/conversion-formats";
import { isImageFile, MAX_DOC_MB, MAX_MULTI_IMAGES, validateImageFile } from "@/lib/file-validation";

import { useFilePreview } from "@/hooks/useFilePreview";

import FeatureGuideModal, { GuideButton } from "@/components/FeatureGuideModal";
import FileUpload from "@/components/FileUpload";
import ProcessingModal from "@/components/ProcessingModal";
import ProcessRecovery from "@/components/ProcessRecovery";
import { showToast } from "@/components/Toast";
import { useRequestVersion } from "@/hooks/useRequestVersion";
import { convertFile, DocumentItem, getDocument, getPreviewUrl } from "@/lib/api";
import { Loader2,
  AlertCircle,
  ArrowRight,
  FileOutput,
  RefreshCw
} from "lucide-react";
import { useRef, useState } from "react";

const FORMAT_LABELS: Record<string, string> = {
  pdf: "Dokumen PDF (.pdf)",
  docx: "Microsoft Word (.docx)",
  jpg: "Gambar JPEG (.jpg)",
  png: "Gambar PNG (.png)",
};

export default function ConverterPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [outputFormat, setOutputFormat] = useState<OutputFormat | "">("");
  const [customTitle, setCustomTitle] = useState<string>("");
  const [docDetails, setDocDetails] = useState<DocumentItem | null>(null);
  const [isFileLoading, setIsFileLoading] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const addImageInputRef = useRef<HTMLInputElement>(null);

  const resultVersionRef = useRequestVersion();
  const process = useToolProcess({
    successMessage: "Dokumen berhasil dikonversi!",
    onDone: async (job) => {
      const version = ++resultVersionRef.current;
      const response = await getDocument(job.document_id);
      if (version === resultVersionRef.current && response.success && response.data) setDocDetails(response.data);
    },
  });
  const { jobId, documentId: docId, doneJob, loading: loading, error: errorMsg, setError: setErrorMsg,
    job, isPolling, pollError, elapsedSeconds, retry: retryPolling, activeJob, uncertain } = process;

  const isMultiImage = files.length > 1 && files.every((f) => isImageFile(f.name));
  const isImageMode = files.length > 0 && files.every((f) => isImageFile(f.name));
  const primaryFile = files[0] || null;

  const availableFormats = getConversionFormats(files);

  const isDone = doneJob?.status === "done";

  // Handle files selected from FileUpload dropzone
  const handleFilesSelected = async (selectedFiles: File[]) => {
    resultVersionRef.current++;
    if (!selectedFiles || selectedFiles.length === 0) return;

    if (selectedFiles.length > 1) {
      if (selectedFiles.length > MAX_MULTI_IMAGES) {
        showToast(
          "error",
          `Maksimal ${MAX_MULTI_IMAGES} gambar yang dapat dipilih sekaligus. Anda memilih ${selectedFiles.length} berkas.`,
          "Batas Jumlah Berkas"
        );
        return;
      }

      setIsFileLoading(true);
      const validImages: File[] = [];
      const invalidErrors: string[] = [];

      for (const f of selectedFiles) {
        const res = await validateImageFile(f);
        if (res.valid) {
          validImages.push(f);
        } else if (res.error) {
          invalidErrors.push(res.error);
        }
      }
      setIsFileLoading(false);

      if (invalidErrors.length > 0) {
        showToast("warning", invalidErrors[0], "Validasi Gambar");
      }

      if (validImages.length === 0) {
        showToast("error", "Tidak ada gambar yang memenuhi aturan validasi backend.", "Gagal Memilih");
        return;
      }

      setFiles(validImages);
      setOutputFormat("pdf");
    } else {
      const f = selectedFiles[0];
      if (isImageFile(f.name)) {
        setIsFileLoading(true);
        const res = await validateImageFile(f);
        setIsFileLoading(false);
        if (!res.valid) {
          showToast("error", res.error || "Berkas gambar tidak memenuhi aturan validasi.", "Validasi Gambar");
          return;
        }
        setFiles([f]);
        setOutputFormat("pdf");
      } else {
        setFiles([f]);
        const exts = getConversionFormats([f]);
        setOutputFormat(exts.length === 1 ? exts[0] : "");
      }
    }

    process.reset();

    setDocDetails(null);
    setErrorMsg(null);
    setIsFullscreen(false);
  };

  const handleAppendImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const newFiles = e.target.files ? Array.from(e.target.files) : [];
    if (newFiles.length === 0) return;

    if (files.length + newFiles.length > MAX_MULTI_IMAGES) {
      showToast(
        "error",
        `Total gambar tidak boleh melebihi ${MAX_MULTI_IMAGES}. Saat ini sudah ada ${files.length} gambar.`,
        "Batas Jumlah Gambar"
      );
      if (addImageInputRef.current) addImageInputRef.current.value = "";
      return;
    }

    setIsFileLoading(true);
    const validImages: File[] = [];
    const invalidErrors: string[] = [];

    for (const f of newFiles) {
      const res = await validateImageFile(f);
      if (res.valid) {
        validImages.push(f);
      } else if (res.error) {
        invalidErrors.push(res.error);
      }
    }
    setIsFileLoading(false);

    if (invalidErrors.length > 0) {
      showToast("warning", invalidErrors[0], "Validasi Gambar");
    }

    if (validImages.length > 0) {
      setFiles((prev) => [...prev, ...validImages]);
      setOutputFormat("pdf");
      showToast("info", `${validImages.length} gambar baru berhasil ditambahkan (total: ${files.length + validImages.length}).`, "Gambar Ditambahkan");
    }

    if (addImageInputRef.current) addImageInputRef.current.value = "";
  };

  const handleRemoveImage = (index: number) => {
    setFiles((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) {
        resetAll();
      }
      return next;
    });
  };

  const handleMoveImage = (index: number, direction: "up" | "down") => {
    setFiles((prev) => {
      const next = [...prev];
      const targetIdx = direction === "up" ? index - 1 : index + 1;
      if (targetIdx < 0 || targetIdx >= next.length) return prev;
      const temp = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = temp;
      return next;
    });
  };

  const handleProcess = async () => {
    if (!files.length || !outputFormat) return;
    resultVersionRef.current++;
    setDocDetails(null); setIsFullscreen(false);
    await process.start(() => convertFile(files.length === 1 ? files[0] : files, outputFormat, customTitle || undefined));
  };

  const resetAll = () => {
    resultVersionRef.current++;
    process.reset();
    setFiles([]);

    setDocDetails(null);

    setOutputFormat("");
    setCustomTitle("");
    setErrorMsg(null);
    setIsFullscreen(false);
  };

  const totalInputSize = files.reduce((acc, f) => acc + f.size, 0);

  // Detected format output info
  const defaultStem = files.length > 1
    ? `${files[0]?.name.split(".")[0] || "dokumen"}_gabungan`
    : (files[0]?.name.split(".")[0] || "dokumen");
  const outputFileName = docDetails?.custom_name || `${defaultStem}_converted.${outputFormat}`;
  const outputExt = outputFileName.split(".").pop()?.toLowerCase() || outputFormat.toLowerCase() || "";
  const isPdfOutput = outputExt === "pdf";
  const isImageOutput = ["jpg", "jpeg", "png"].includes(outputExt);
  const isZipOutput = outputExt === "zip" || outputFileName.toLowerCase().endsWith(".zip");
  const isDocxOutput = ["docx", "doc"].includes(outputExt);

  const previewUrl = useFilePreview(isDone && docId && (isPdfOutput || isImageOutput) ? getPreviewUrl(docId) : null);

  return (
    <ToolPage>
      {/* Header */}
      <ToolHeader title="Konversi dokumen" description="Ubah format dokumen atau gabungkan gambar menjadi PDF." actions={<GuideButton onClick={() => setShowGuide(true)} />} />
      <ToolResultAvailability documentId={docId} done={isDone} />
      {uncertain && <ProcessRecovery />}

      {isDone && docId ? (
        /* =========================================================================
           RICH RESULT VIEW (Interactive Document Preview & Metadata Panel)
           ========================================================================= */
        <ConverterResult
          outputExt={outputExt}
          isPdfOutput={isPdfOutput}
          isImageOutput={isImageOutput}
          previewUrl={previewUrl}
          setIsFullscreen={setIsFullscreen}
          isZipOutput={isZipOutput}
          isDocxOutput={isDocxOutput}
          files={files}
          primaryFile={primaryFile}
          totalInputSize={totalInputSize}
          outputFileName={outputFileName}
          docDetails={docDetails}
          docId={docId}
          resetAll={resetAll}
        />
      ) : (
        /* =========================================================================
           FORM & SETUP GRID (Before conversion is finished)
           ========================================================================= */
        <div className={["grid-2", styles.alignStart].join(" ")}>
          {/* Upload & Setup Column */}
          <ToolStack gap={16}>

            {/* Keep the uploader mounted while a single document is selected */}
            {!isImageMode && (
              <div className="card">
                <h3 className={styles.sectionTitle}>
                  {files.length ? "Dokumen Sumber Terpilih" : "Pilih Dokumen atau Gambar"}
                </h3>
                <FileUpload
                  accept=".pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png"
                  label="Pilih atau Letakkan Berkas"
                  description="Mendukung PDF, Word, Excel, PPT, atau pilih banyak Gambar (JPG/PNG)"
                  onFilesSelected={handleFilesSelected}
                  onFileSelected={(f) => handleFilesSelected([f])}
                  onFileClear={resetAll}
                  onLoadingChange={setIsFileLoading}
                  disabled={isPolling || loading || activeJob || uncertain}
                  multiple={true}
                />
              </div>
            )}

            {/* Case C: Image Mode (1 or more JPG/PNG files) */}
            {isImageMode && (
              <ConverterImageBatch
                files={files}
                totalInputSize={totalInputSize}
                addImageInputRef={addImageInputRef}
                isPolling={isPolling}
                loading={loading}
                activeJob={activeJob}
                uncertain={uncertain}
                resetAll={resetAll}
                handleAppendImages={handleAppendImages}
                handleMoveImage={handleMoveImage}
                handleRemoveImage={handleRemoveImage}
              />
            )}

            {/* Format selection */}
            {files.length > 0 && availableFormats.length > 0 && (
              <div className="card animate-fade-in" style={{ opacity: isFileLoading ? 0.6 : 1, transition: "opacity 0.2s ease" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
                  <h3 className={styles.title15NoMargin}>
                    Pilih Format Output
                  </h3>
                  {isFileLoading && (
                    <span className={styles.loadingHint}>
                      <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Menyiapkan...
                    </span>
                  )}
                </div>
                <ToolStack gap={8}>
                  {availableFormats.map((fmt) => (
                    <label
                      key={fmt}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        padding: "12px 16px",
                        borderRadius: "var(--radius-inputs)",
                        cursor: (isPolling || loading || isFileLoading) ? "not-allowed" : "pointer",
                        border: `1px solid ${outputFormat === fmt ? "var(--color-electric-blue)" : "var(--color-ash)"}`,
                        background: outputFormat === fmt ? "var(--color-active-blue)" : "var(--color-canvas-white)",
                        transition: "var(--transition-fast)",
                      }}
                    >
                      <input
                        type="radio"
                        name="outputFormat"
                        value={fmt}
                        checked={outputFormat === fmt}
                        onChange={() => setOutputFormat(fmt)}
                        disabled={isPolling || loading || isFileLoading || isImageMode || activeJob || uncertain}
                        style={{ accentColor: "var(--color-electric-blue)" }}
                      />
                      <span className={styles.title14}>
                        {FORMAT_LABELS[fmt]}
                      </span>
                    </label>
                  ))}
                </ToolStack>
              </div>
            )}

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
              disabled={
                files.length === 0 ||
                !outputFormat ||
                loading ||
                isPolling ||
                isFileLoading ||
                totalInputSize > MAX_DOC_MB * 1024 * 1024
                || activeJob || uncertain}
            >
              {isFileLoading ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Menyiapkan Berkas...
                </>
              ) : loading ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Menyiapkan Konversi...
                </>
              ) : isPolling ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Sedang Mengonversi Dokumen...
                </>
              ) : (
                <>
                  {isMultiImage
                    ? `Konversi & Gabungkan ${files.length} Gambar ke PDF`
                    : "Konversi Sekarang"} <ArrowRight size={16} />
                </>
              )}
            </button>
          </ToolStack>

          {/* Info Column */}
          <div>
            <div className={["card", styles.dashedCard].join(" ")}>
              <div className={styles.sectionHeadingRow}>
                <FileOutput size={18} className={styles.textMuted} />
                <h4 className={styles.title14}>
                  Alur Pemrosesan
                </h4>
              </div>
              <p className={styles.bodyDescription}>
                Unggah dokumen tunggal (PDF / Office) untuk dikonversi ke format lain, atau unggah beberapa gambar sekaligus (JPG / PNG) untuk digabungkan secara instan menjadi satu dokumen PDF siap pakai.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      {isFullscreen && docId && (
        <ConverterFullscreen
          setIsFullscreen={setIsFullscreen}
          outputFileName={outputFileName}
          docId={docId}
          isPdfOutput={isPdfOutput}
          previewUrl={previewUrl}
          isImageOutput={isImageOutput}
        />
      )}

      {/* Processing Modal Overlay */}
      <ProcessingModal
        isOpen={loading || isPolling || Boolean(pollError && jobId)}
        title="Sedang Mengonversi Dokumen"
        subtitle="Mohon tunggu sebentar, sistem sedang memproses dan mengonversi berkas Anda."
        filename={files.length > 1 ? `${files.length} Berkas Gambar` : primaryFile?.name}
        targetFormat={outputFormat || undefined}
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
        feature="converter"
      />
    </ToolPage>
  );
}
