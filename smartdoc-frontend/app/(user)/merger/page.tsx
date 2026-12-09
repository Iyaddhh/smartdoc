"use client";

import MergeSequenceOptions from "@/components/tools/merger/MergeSequenceOptions";

import MergeInsertOptions from "@/components/tools/merger/MergeInsertOptions";

import { useToolProcess } from "@/hooks/useToolProcess";

import { ToolHeader, ToolPage, ToolResultHeader, ToolStack } from "@/components/tools/ToolLayout";
import styles from "@/components/tools/tools.module.css";

import ToolResultAvailability from "@/components/ToolResultAvailability";

import DownloadLink from "@/components/DownloadLink";

import FeatureGuideModal, { GuideButton } from "@/components/FeatureGuideModal";
import ProcessingModal from "@/components/ProcessingModal";
import ProcessRecovery from "@/components/ProcessRecovery";
import { showToast } from "@/components/Toast";
import { useRequestVersion } from "@/hooks/useRequestVersion";
import { getDownloadUrl, getMergerDocInfo, mergeDocuments } from "@/lib/api";
import { Zap, FileText,
  Combine,
  Download,
  Layers,
  RotateCcw,
  Sparkles
} from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

type MergeTabMode = "sequence" | "insert";
type InsertPos = "start" | "end" | "custom";

export default function MergerPage() {
  const [tabMode, setTabMode] = useState<MergeTabMode>("insert");

  // State for Sequence Mode
  const [files, setFiles] = useState<File[]>([]);

  // State for Insert Mode
  const [mainDoc, setMainDoc] = useState<File | null>(null);
  const [mainDocPages, setMainDocPages] = useState<number>(1);
  const [insertDoc, setInsertDoc] = useState<File | null>(null);
  const [insertPos, setInsertPos] = useState<InsertPos>("start");
  const [afterPage, setAfterPage] = useState<number>(1);
  const [fetchingMainInfo, setFetchingMainInfo] = useState(false);

  // Common State
  const [customTitle, setCustomTitle] = useState("Dokumen_Gabungan");
  const [showGuide, setShowGuide] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const process = useToolProcess({
    successMessage: "Penggabungan dokumen berhasil diselesaikan!",
  });
  const { jobId, documentId: documentId, doneJob, loading: isSubmitting, error: submitError, setError: setSubmitError,
    job, isPolling, pollError, elapsedSeconds, retry: retryPolling, activeJob, uncertain } = process;

  const isDone = doneJob?.status === "done";

  // Handle Main Doc Select in Insert Mode
  const infoVersionRef = useRequestVersion();
  const handleMainDocSelect = async (f: File) => {
    const version = ++infoVersionRef.current;
    setMainDoc(f);
    process.reset();

    setSubmitError(null);

    setFetchingMainInfo(true);
    const res = await getMergerDocInfo(f);
    if (version !== infoVersionRef.current) return false;
    setFetchingMainInfo(false);

    if (res.success && res.data) {
      setMainDocPages(res.data.total_pages);
      setAfterPage(Math.min(1, res.data.total_pages));
    }
    return { preview: res.success ? res.data : null };
  };

  // Handle Insert Doc Select
  const handleInsertDocSelect = (f: File) => {
    setInsertDoc(f);
    process.reset();

    setSubmitError(null);
  };

  // Handle adding files in Sequence Mode
  const handleAddFiles = (newFileList: FileList | null) => {
    if (!newFileList || newFileList.length === 0) return;
    const incoming = Array.from(newFileList);
    const valid: File[] = [];

    for (const f of incoming) {
      const ext = f.name.split(".").pop()?.toLowerCase() || "";
      const isImg = ["jpg", "jpeg", "png"].includes(ext);
      const limitMb = isImg ? 12 : 35;
      if (f.size > limitMb * 1024 * 1024) {
        showToast("error", `Berkas "${f.name}" melebihi batas ${limitMb} MB untuk ${isImg ? "gambar" : "dokumen"}.`, "Ukuran Terlalu Besar");
      } else {
        valid.push(f);
      }
    }

    if (valid.length > 0) {
      setFiles((prev) => [...prev, ...valid]);
      process.reset();

      setSubmitError(null);
      showToast("info", `${valid.length} berkas ditambahkan ke antrean.`, "Berkas Ditambahkan");
    }
  };

  const moveFileUp = (index: number) => {
    if (index === 0 || jobId) return;
    setFiles((prev) => {
      const next = [...prev];
      const temp = next[index - 1];
      next[index - 1] = next[index];
      next[index] = temp;
      return next;
    });
  };

  const moveFileDown = (index: number) => {
    if (index === files.length - 1 || jobId) return;
    setFiles((prev) => {
      const next = [...prev];
      const temp = next[index + 1];
      next[index + 1] = next[index];
      next[index] = temp;
      return next;
    });
  };

  const moveToStart = (index: number) => {
    if (index === 0 || jobId) return;
    setFiles((prev) => {
      const item = prev[index];
      const rest = prev.filter((_, i) => i !== index);
      return [item, ...rest];
    });
  };

  const moveToEnd = (index: number) => {
    if (index === files.length - 1 || jobId) return;
    setFiles((prev) => {
      const item = prev[index];
      const rest = prev.filter((_, i) => i !== index);
      return [...rest, item];
    });
  };
  // Handle Multiple File Selection in Sequence Mode
  const removeFile = (index: number) => {
    if (jobId) return;
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleProcess = async () => {
    if (tabMode === "insert") {
      if (!mainDoc || !insertDoc) { setSubmitError("Harap pilih Dokumen Utama dan Dokumen yang ingin disisipkan."); return; }
      await process.start(() => mergeDocuments({
        files: [mainDoc, insertDoc], mergeMode: "insert",
        insertPosition: insertPos, afterPage: insertPos === "custom" ? afterPage : undefined, customTitle: customTitle.trim() || undefined
      }));
    } else {
      if (files.length < 2) { setSubmitError("Harap pilih minimal 2 berkas untuk digabungkan."); return; }
      await process.start(() => mergeDocuments({ files, mergeMode: "sequence", customTitle: customTitle.trim() || undefined }));
    }
  };

  const handleReset = () => {
    infoVersionRef.current++;
    setFetchingMainInfo(false);
    process.reset();
    setFiles([]);
    setMainDoc(null);
    setInsertDoc(null);

    setSubmitError(null);
    setCustomTitle("Dokumen_Gabungan");
  };

  return (
    <ToolPage>
      {/* Page Header */}
      <ToolHeader title="Gabung berkas" description="Susun dan gabungkan berkas menjadi satu dokumen PDF." actions={<GuideButton onClick={() => setShowGuide(true)} />} />
      <ToolResultAvailability documentId={documentId} done={isDone} />
      {uncertain && <ProcessRecovery />}

      {/* Mode Selector Tabs */}
      <div className={styles.modeTabs}>
        <button
          type="button"
          onClick={() => !jobId && setTabMode("insert")}
          className={[`btn ${tabMode === "insert" ? "btn-primary" : "btn-secondary"}`, styles.text13].join(" ")}

          disabled={!!jobId || activeJob || uncertain}
        >
          <Combine size={14} /> Sisipkan ke Dokumen (Awal / Akhir / Custom)
        </button>
        <button
          type="button"
          onClick={() => !jobId && setTabMode("sequence")}
          className={[`btn ${tabMode === "sequence" ? "btn-primary" : "btn-secondary"}`, styles.text13].join(" ")}

          disabled={!!jobId || activeJob || uncertain}
        >
          <Layers size={14} /> Urutan Bebas Banyak Berkas
        </button>
      </div>

      <div className={["grid-2", styles.alignStart].join(" ")}>
        {/* =========================================================================
            LEFT COLUMN: Controls according to chosen mode
            ========================================================================= */}
        <ToolStack gap={20} className={styles.minWidth0}>
          {/* ======================= MODE 1: SMART INSERT ======================= */}
          {tabMode === "insert" && (
            <MergeInsertOptions
              mainDoc={mainDoc}
              mainDocPages={mainDocPages}
              handleMainDocSelect={handleMainDocSelect}
              setMainDoc={setMainDoc}
              resetProcess={process.reset}
              isSubmitting={isSubmitting}
              jobId={jobId}
              activeJob={activeJob}
              uncertain={uncertain}
              fetchingMainInfo={fetchingMainInfo}
              handleInsertDocSelect={handleInsertDocSelect}
              setInsertDoc={setInsertDoc}
              insertDoc={insertDoc}
              setInsertPos={setInsertPos}
              insertPos={insertPos}
              afterPage={afterPage}
              setAfterPage={setAfterPage}
              customTitle={customTitle}
              setCustomTitle={setCustomTitle}
              submitError={submitError}
              handleProcess={handleProcess}
            />
          )}

          {/* ======================= MODE 2: FREE SEQUENCE ======================= */}
          {tabMode === "sequence" && (
            <MergeSequenceOptions
              files={files}
              fileInputRef={fileInputRef}
              handleAddFiles={handleAddFiles}
              isSubmitting={isSubmitting}
              jobId={jobId}
              activeJob={activeJob}
              uncertain={uncertain}
              moveToStart={moveToStart}
              moveFileUp={moveFileUp}
              moveFileDown={moveFileDown}
              moveToEnd={moveToEnd}
              removeFile={removeFile}
              customTitle={customTitle}
              setCustomTitle={setCustomTitle}
              submitError={submitError}
              handleProcess={handleProcess}
            />
          )}
        </ToolStack>

        {/* =========================================================================
            RIGHT COLUMN: Live Visual Assembly Flow Diagram & Processing Card
            ========================================================================= */}
        <ToolStack gap={20}>
          {isDone && documentId ? (
            <div className="result-panel animate-fade-in">
              <ToolResultHeader title="Dokumen Berhasil Digabungkan!" description={<>Hasil penggabungan sesuai posisi yang Anda pilih telah selesai dan siap diunduh.</>} />

              <div className={styles.resultActions}>
                <DownloadLink href={getDownloadUrl(documentId)} download className={["btn btn-primary btn-lg", styles.grow].join(" ")}><Download size={16} /> Unduh PDF Hasil</DownloadLink>
                <button className={["btn btn-secondary btn-lg", styles.grow].join(" ")} onClick={handleReset}>
                  <RotateCcw size={15} /> Gabungkan Berkas Lain
                </button>
              </div>
            </div>
          ) : (
            /* Visual Flow Assembly Canvas */
            <ToolStack className="card" gap={16}>
              <div className={styles.row8}>
                <Sparkles size={16} className={styles.textBlue} />
                <h3 className={styles.title15}>
                  Visual Struktur Hasil Dokumen
                </h3>
              </div>

              {tabMode === "insert" ? (
                mainDoc && insertDoc ? (
                  /* Visual Flow Blocks for Insertion */
                  <ToolStack gap={12}>
                    <p className={styles.textMutedCompact}>
                      Struktur urutan halaman hasil penggabungan:
                    </p>

                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                        background: "var(--color-canvas-white)",
                        padding: "16px",
                        borderRadius: "var(--radius-inputs)",
                        border: "1px solid var(--color-ash)",
                      }}
                    >
                      {insertPos === "start" && (
                        <>
                          <div className={styles.activeNotice}>
                            <Zap size={13} aria-hidden="true" className={styles.inlineIcon} /> [DI AWAL] {insertDoc.name}
                          </div>
                          <div className={styles.centerMuted}>↓ disambung dengan</div>
                          <div className={styles.notice}>
                            <FileText size={13} aria-hidden="true" className={styles.inlineIcon} /> [DOKUMEN UTAMA] {mainDoc.name} (Hal 1 s/d {mainDocPages})
                          </div>
                        </>
                      )}

                      {insertPos === "end" && (
                        <>
                          <div className={styles.notice}>
                            <FileText size={13} aria-hidden="true" className={styles.inlineIcon} /> [DOKUMEN UTAMA] {mainDoc.name} (Hal 1 s/d {mainDocPages})
                          </div>
                          <div className={styles.centerMuted}>↓ disambung dengan</div>
                          <div className={styles.activeNotice}>
                            <Zap size={13} aria-hidden="true" className={styles.inlineIcon} /> [DI AKHIR] {insertDoc.name}
                          </div>
                        </>
                      )}

                      {insertPos === "custom" && (
                        <>
                          <div className={styles.compactNotice}>
                            <FileText size={13} aria-hidden="true" className={styles.inlineIcon} /> [DOKUMEN UTAMA] Halaman 1 s/d {afterPage}
                          </div>
                          <div style={{ textAlign: "center", color: "var(--color-electric-blue)", fontSize: "var(--text-caption)", fontWeight: 500 }}>
                            <Zap size={12} aria-hidden="true" className={styles.inlineIcon} /> DISISIPKAN DI SINI (Setelah Hal {afterPage})
                          </div>
                          <div style={{ padding: "8px 12px", background: "var(--color-active-blue)", border: "1px solid var(--color-electric-blue)", borderRadius: "var(--radius-cardssmall)", fontSize: "var(--text-body-sm)", fontWeight: 500, color: "var(--color-electric-blue)" }}>
                            <FileText size={13} aria-hidden="true" className={styles.inlineIcon} /> {insertDoc.name}
                          </div>
                          {afterPage < mainDocPages && (
                            <>
                              <div style={{ textAlign: "center", color: "var(--color-graphite)", fontSize: "var(--text-caption)" }}>↓ dilanjutkan dengan</div>
                              <div className={styles.compactNotice}>
                                <FileText size={13} aria-hidden="true" className={styles.inlineIcon} /> [DOKUMEN UTAMA] Halaman {afterPage + 1} s/d {mainDocPages}
                              </div>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </ToolStack>
                ) : (
                  <div style={{ textAlign: "center", padding: "40px 16px", color: "var(--color-graphite)", fontSize: "var(--text-body-sm)" }}>
                    Pilih Dokumen Utama dan Dokumen Sisipan di sebelah kiri untuk melihat simulasi alur penyisipan.
                  </div>
                )
              ) : (
                /* Sequence Mode Tips */
                <div style={{ display: "flex", flexDirection: "column", gap: "12px", fontSize: "var(--text-body-sm)", color: "var(--color-graphite)", lineHeight: 1.55 }}>
                  <p>
                    <strong>Pengaturan Posisi Instan:</strong> Gunakan ikon panah ke garis atas/bawah untuk langsung memindahkan dokumen ke urutan paling pertama (cover) atau paling terakhir (lampiran).
                  </p>
                  <p>
                    <strong>Lintas Format:</strong> Anda dapat mencampur dokumen PDF, Word, Excel, PPTX, dan Gambar JPG/PNG dalam antrean yang sama.
                  </p>
                </div>
              )}

              <div className={styles.footerRow}>
                <span className={styles.textMuted}>Hasil sementara tersedia di riwayat</span>
                <Link href="/riwayat-dokumen" className={styles.linkAccent}>
                  Buka Riwayat Dokumen →
                </Link>
              </div>
            </ToolStack>
          )}
        </ToolStack>
      </div>
      {/* Processing Modal Overlay */}
      <ProcessingModal
        isOpen={isSubmitting || isPolling || Boolean((pollError || submitError) && jobId && !isDone)}
        title="Sedang Menggabungkan Dokumen"
        subtitle="Mohon tunggu sebentar, sistem sedang menyatukan seluruh berkas dan halaman dokumen Anda."
        filename={tabMode === "insert" ? (mainDoc?.name || "Dokumen") : `${files.length} Dokumen Terpilih`}
        targetFormat="PDF"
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
        feature="merger"
      />
    </ToolPage>
  );
}
