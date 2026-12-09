"use client";

import React, { useId, useState } from "react";
import ProcessRecovery from "@/components/ProcessRecovery";
import Modal from "@/components/ui/Modal";
import { useClientReady } from "@/hooks/useClientReady";
import { JobStatus } from "@/lib/api";
import { processingProgress } from "@/lib/processing-progress";
import { Loader2, Timer, Sparkles, XCircle, RefreshCw, FileOutput } from "lucide-react";

interface ProcessingModalProps {
  isOpen: boolean;
  title?: string;
  subtitle?: string;
  filename?: string;
  targetFormat?: string;
  job: JobStatus | null;
  isPolling: boolean;
  error?: string | null;
  elapsedSeconds?: number;
  onRetry?: () => void;
  onClose?: () => void;
  jobId?: string | null;
  onRefresh?: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export default function ProcessingModal({
  isOpen,
  title = "Sedang Mengonversi Dokumen",
  subtitle = "Mohon tunggu sebentar, sistem sedang memproses berkas Anda.",
  filename,
  targetFormat,
  job,
  isPolling,
  error,
  elapsedSeconds = 0,
  onRetry,
  onClose,
  jobId,
  onRefresh,
}: ProcessingModalProps) {
  const mounted = useClientReady();
  const [dismissedJobId, setDismissedJobId] = useState<string | null>(null);


  const titleId = useId();
  const descriptionId = useId();

  if (!mounted || !isOpen) return null;

  const { status, progress, message } = processingProgress(job, isPolling, error);
  const readFailure = Boolean(error && jobId && job?.status !== "failed");
  const refresh = () => { setDismissedJobId(null); onRefresh?.(); };
  const close = readFailure ? () => setDismissedJobId(jobId || null) : onClose;
  if (jobId && dismissedJobId === jobId && readFailure) return <ProcessRecovery onRefresh={refresh} />;

  const modalContent = (
    <Modal open={isOpen} onClose={status === "failed" ? close : undefined}
      aria-labelledby={titleId} aria-describedby={descriptionId}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: "100vw",
        height: "100vh",
        backgroundColor: "var(--color-backdrop)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 99999,
        padding: "20px",
        boxSizing: "border-box",
        animation: "fadeIn 0.2s ease-out",
      }}
    >
      <div
        className="card animate-fade-in"
        style={{
          width: "100%",
          maxWidth: "460px",
          background: "var(--color-canvas-white)",
          borderRadius: "var(--radius-cards)",
          padding: "var(--card-padding)",
          boxShadow: "none",
          display: "flex",
          flexDirection: "column",
          gap: "20px",
          position: "relative",
        }}
      >
        {/* Top Header Icon & Title */}
        <div style={{ display: "flex", alignItems: "flex-start", gap: "16px" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "var(--radius-cardssmall)",
              background: status === "failed" ? "var(--clr-error-bg)" : "var(--color-active-blue)",
              color: status === "failed" ? "var(--clr-error)" : "var(--color-electric-blue)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {status === "failed" ? (
              <XCircle size={24} />
            ) : (
              <Loader2 size={24} className="animate-spin" />
            )}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 id={titleId}
              style={{
                fontSize: "var(--text-body-lg)",
                fontWeight: 500,
                color: "var(--color-midnight-ink)",
                marginBottom: "4px",
              }}
            >
              {readFailure ? "Status proses belum dapat dipastikan" : status === "failed" ? "Pemrosesan terkendala" : title}
            </h3>
            <p id={descriptionId}
              style={{
                fontSize: "var(--text-body-sm)",
                color: "var(--color-graphite)",
                lineHeight: 1.4,
              }}
            >
              {readFailure ? "Proses mungkin masih berjalan. Periksa status lagi tanpa mengunggah ulang berkas." : status === "failed" ? "Proses dokumen tidak berhasil diselesaikan." : subtitle}
            </p>
          </div>
        </div>

        {/* File Info Box */}
        {(filename || targetFormat) && (
          <div
            style={{
              background: "var(--color-canvas-white)",
              border: "1px solid var(--color-ash)",
              borderRadius: "var(--radius-cardssmall)",
              padding: "12px 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
              <FileOutput size={16} style={{ color: "var(--color-graphite)", flexShrink: 0 }} />
              <span
                style={{
                  fontSize: "var(--text-body-sm)",
                  fontWeight: 500,
                  color: "var(--color-midnight-ink)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {filename || "Dokumen"}
              </span>
            </div>

            {targetFormat && (
              <span className="badge badge-neutral" style={{ flexShrink: 0, fontSize: "var(--text-caption)", fontWeight: 500 }}>
                Ke {targetFormat.toUpperCase()}
              </span>
            )}
          </div>
        )}

        {/* Progress & Status Section */}
        {status !== "failed" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <p role="status" aria-live="polite">{message}</p>
            {/* Progress Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span
                style={{
                  fontSize: "var(--text-body-sm)",
                  color: "var(--color-graphite)",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <Timer size={13} />
                Berjalan: <strong>{formatDuration(elapsedSeconds)}</strong>
              </span>

              <span
                style={{
                  fontSize: "var(--text-body-sm)",
                  fontWeight: 500,
                  color: "var(--color-electric-blue)",
                }}
              >
                {progress === null ? "Memproses…" : `${progress}%`}
              </span>
            </div>

            {/* Progress Bar */}
            <div className="progress-bar-track" role="progressbar" aria-label="Progres pemrosesan dokumen"
              aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress ?? undefined}
              aria-valuetext={progress === null ? "Persentase belum tersedia" : `${progress}%`}
              style={{ height: "7px", borderRadius: "var(--radius-full)" }}>
              <div
                className={`progress-bar-fill${progress === null ? " progress-bar-fill--indeterminate" : ""}`}
                style={{
                  width: progress === null ? "35%" : `${progress}%`,
                  background: "var(--color-electric-blue)",
                  transition: "width 0.4s ease",
                  borderRadius: "var(--radius-full)",
                }}
              />
            </div>

            {/* Dynamic Step Detail */}
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "2px" }}>
              <Sparkles size={13} style={{ color: "var(--color-electric-blue)", flexShrink: 0 }} />
              <span style={{ fontSize: "var(--text-body-sm)", color: "var(--color-graphite)" }}>
                {progress === null ? "Persentase akan ditampilkan jika tersedia dari layanan." : "Persentase dilaporkan oleh layanan pemrosesan."}
              </span>
            </div>
          </div>
        ) : (
          /* Error Box */
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div role="alert" className="alert alert-error" style={{ fontSize: "var(--text-body-sm)" }}>
              {error || message}
            </div>

            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "4px" }}>
              {close && (
                <button className="btn btn-secondary btn-sm" onClick={close}>
                  Tutup
                </button>
              )}
              {(readFailure ? onRefresh : job?.status === "failed" && onRetry) && (
                <button className="btn btn-primary btn-sm" onClick={readFailure ? refresh : onRetry}>
                  <RefreshCw size={13} /> {readFailure ? "Periksa status lagi" : "Proses ulang"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );

  return modalContent;
}
