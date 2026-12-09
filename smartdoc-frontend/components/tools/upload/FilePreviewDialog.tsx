"use client";
import uploadStyles from "./upload.module.css";
import Modal from "@/components/ui/Modal";
import {
  FileSearch,
  Layers,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut
} from "lucide-react";
import type * as React from "react";
import { useState } from "react";

interface Props {
  onClose: () => void;
  selectedFile: File | null;
  isPdf: boolean | undefined;
  pdfBlobUrl: string | null;
  displayPages: string[];
  loadingThumbnail: boolean;
  onRefresh: () => void;
}

export default function FilePreviewDialog({ onClose, selectedFile, isPdf, pdfBlobUrl, displayPages, loadingThumbnail, onRefresh }: Props) {
  const [zoomScale, setZoomScale] = useState(1);
  const [viewMode, setViewMode] = useState<"pages" | "native">("pages");
  const handleZoomIn = (e: React.MouseEvent) => {
    e.stopPropagation();
    setZoomScale((prev) => Math.min(2.5, +(prev + 0.25).toFixed(2)));
  };

  const handleZoomOut = (e: React.MouseEvent) => {
    e.stopPropagation();
    setZoomScale((prev) => Math.max(0.5, +(prev - 0.25).toFixed(2)));
  };

  const handleResetZoom = (e: React.MouseEvent) => {
    e.stopPropagation();
    setZoomScale(1);
  };


  return (<Modal open onClose={onClose}
    className="file-upload-preview"
    aria-label="Pratinjau dokumen"
    style={{
      position: "fixed",
      top: 0,
      left: 0,
      width: "100vw",
      height: "100vh",
      margin: 0,
      padding: 0,
      background: "var(--color-backdrop-strong)",
      backdropFilter: "blur(14px)",
      WebkitBackdropFilter: "blur(14px)",
      zIndex: 999999,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      overflow: "hidden",
      boxSizing: "border-box",
    }}
  >
    {/* Floating Sticky Header Controls */}
    <div
      className="file-upload-preview-toolbar"
      onClick={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        top: "16px",
        left: "50%",
        transform: "translateX(-50%)",
        width: "min(960px, 94vw)",
        background: "color-mix(in srgb, var(--color-canvas-white) 96%, transparent)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        borderRadius: "var(--radius-cardssmall)",
        padding: "12px 20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        boxShadow: "none",
        border: "1px solid color-mix(in srgb, var(--color-canvas-white) 60%, transparent)",
        zIndex: 100,
      }}
    >
      {/* File Info */}
      <div className="file-upload-preview-info" style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: "var(--radius-cardssmall)",
            background: "var(--color-canvas-white)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--color-electric-blue)",
            flexShrink: 0,
          }}
        >
          <Layers size={17} />
        </div>
        <div style={{ minWidth: 0 }}>
          <p
            style={{
              fontWeight: 500,
              fontSize: "var(--text-body)",
              color: "var(--color-midnight-ink)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              maxWidth: "340px",
            }}
          >
            {selectedFile?.name}
          </p>
          <p style={{ fontSize: "var(--text-body-sm)", color: "var(--color-graphite)", marginTop: "1px" }}>
            {isPdf && pdfBlobUrl && viewMode === "native"
              ? "Mode Pembaca PDF Asli (Vektor Tajam 100%)"
              : displayPages.length ? `${displayPages.length} Halaman · Gulir ke bawah untuk melihat halaman berikutnya` : "Pratinjau halaman belum tersedia"}
          </p>
        </div>
      </div>

      {/* Controls & View Mode Toggle */}
      <div className="file-upload-preview-actions" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        {/* PDF Native Mode Switch */}
        {isPdf && pdfBlobUrl && (
          <button
            type="button"
            onClick={() => setViewMode(viewMode === "native" ? "pages" : "native")}
            className={`btn btn-sm ${viewMode === "native" ? "btn-primary" : "btn-secondary"} ${uploadStyles.modeToggle}`}
            title="Ganti antara mode lembar halaman atau pembaca PDF bawaan browser"
          >
            <FileSearch size={13} />
            {viewMode === "native" ? "Lihat Lembar" : "Mode PDF Asli"}
          </button>
        )}

        {/* Zoom Buttons Group (Active in pages mode) */}
        {viewMode === "pages" && (
          <div className={uploadStyles.zoomGroup} role="group" aria-label="Kontrol zoom pratinjau">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoomScale <= 0.5}
              title="Perkecil (Zoom Out)"
              aria-label="Perkecil pratinjau"
              className={uploadStyles.zoomButton}
            >
              <ZoomOut size={15} aria-hidden="true" />
            </button>

            <span className={uploadStyles.zoomValue} aria-live="polite">
              {Math.round(zoomScale * 100)}%
            </span>

            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoomScale >= 2.5}
              title="Perbesar (Zoom In)"
              aria-label="Perbesar pratinjau"
              className={uploadStyles.zoomButton}
            >
              <ZoomIn size={15} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleResetZoom}
              title="Reset Zoom (100%)"
              aria-label="Kembalikan zoom ke 100%"
              className={[uploadStyles.zoomButton, uploadStyles.zoomReset].join(" ")}
            >
              <RotateCcw size={13} aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className={["btn btn-secondary btn-sm", uploadStyles.roundIconAction].join(" ")}
          title="Tutup Pratinjau (Esc)"
          aria-label="Tutup pratinjau dokumen"
          data-modal-autofocus
        >
          <X size={17} />
        </button>
      </div>
    </div>

    {/* Viewport Content */}
    {viewMode === "native" && pdfBlobUrl ? (
      /* Native Vector PDF Viewport */
      <div
        className="file-upload-preview-viewport"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(1100px, 96vw)",
          height: "calc(100vh - 120px)",
          marginTop: "84px",
          borderRadius: "var(--radius-cardssmall)",
          overflow: "hidden",
          boxShadow: "none",
          background: "var(--color-canvas-white)",
        }}
      >
        <iframe
          src={`${pdfBlobUrl}#toolbar=1&navpanes=1`}
          style={{ width: "100%", height: "100%", border: "none" }}
          title="Pratinjau Dokumen PDF Asli"
        />
      </div>
    ) : (
      /* Multi-Page Ultra-HD Scrollable Canvas */
      <div
        className="file-upload-preview-pages"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100vw",
          height: "100vh",
          overflowY: "auto",
          overflowX: "auto",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          paddingTop: "90px",
          paddingBottom: "60px",
          paddingLeft: "20px",
          paddingRight: "20px",
          gap: "36px",
          boxSizing: "border-box",
        }}
      >
        {displayPages.length === 0 && <div className="card" role="status" style={{ maxWidth: 420, textAlign: "center", display: "grid", gap: 12 }}>
          <p>{loadingThumbnail ? "Menyiapkan pratinjau halaman…" : "Pratinjau halaman belum berhasil dimuat. Silakan coba lagi."}</p>
          <button type="button" className="btn btn-secondary" disabled={loadingThumbnail} onClick={() => { if (selectedFile) void onRefresh(); }}>Coba ulang halaman</button>
        </div>}
        {displayPages.map((pageSrc, idx) => (
          <div
            key={idx}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "12px",
              transition: "transform 0.15s ease-out",
              transform: `scale(${zoomScale})`,
              transformOrigin: "top center",
              width: "100%",
              maxWidth: "900px",
            }}
          >
            {/* Page Number Badge */}
            <div
              style={{
                background: "color-mix(in srgb, var(--color-midnight-ink) 88%, transparent)",
                color: "var(--color-canvas-white)",
                fontSize: "var(--text-caption)",
                fontWeight: 500,
                padding: "4px 16px",
                borderRadius: "var(--radius-full)",
                backdropFilter: "blur(6px)",
                boxShadow: "none",
                letterSpacing: "-0.01em",
              }}
            >
              Halaman {idx + 1} dari {displayPages.length}
            </div>

            {/* Page Container */}
            <div
              style={{
                background: "var(--color-canvas-white)",
                borderRadius: "var(--radius-cardssmall)",
                boxShadow: "none",
                border: "1px solid color-mix(in srgb, var(--color-canvas-white) 25%, transparent)",
                overflow: "hidden",
                width: "100%",
                display: "flex",
                justifyContent: "center",
              }}
            >
              <img
                src={pageSrc}
                alt={`Halaman ${idx + 1} - ${selectedFile?.name}`}
                style={{
                  width: "100%",
                  height: "auto",
                  display: "block",
                  userSelect: "none",
                }}
              />
            </div>
          </div>
        ))}
      </div>
    )}

    {/* Bottom Hint */}
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        bottom: "16px",
        left: "50%",
        transform: "translateX(-50%)",
        color: "color-mix(in srgb, var(--color-canvas-white) 85%, transparent)",
        fontSize: "var(--text-body-sm)",
        fontWeight: 500,
        padding: "4px 16px",
        borderRadius: "var(--radius-full)",
        background: "color-mix(in srgb, var(--color-primary-action-fill) 50%, transparent)",
        backdropFilter: "blur(8px)",
        pointerEvents: "none",
      }}
    >
      Tekan <kbd style={{ padding: "1px 8px", background: "color-mix(in srgb, var(--color-canvas-white) 25%, transparent)", borderRadius: "var(--radius-cardssmall)" }}>Esc</kbd> atau klik di luar dokumen untuk menutup
    </div>
  </Modal>);
}
