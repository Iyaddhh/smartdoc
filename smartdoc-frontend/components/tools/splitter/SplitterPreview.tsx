"use client";
import { ToolStack } from "@/components/tools/ToolLayout";
import styles from "@/components/tools/tools.module.css";
import { DocumentInfo } from "@/lib/api";
import { Loader2,
  Check,
  Eye,
  FileText,
  Maximize2
} from "lucide-react";
import type * as React from "react";

type SplitMode = "extract_range" | "fixed_interval" | "all_single";

interface Props {
  fetchingInfo: boolean;
  isFileLoading: boolean;
  docInfo: DocumentInfo | null;
  splitMode: SplitMode;
  selectAllPages: () => void;
  jobId: string | null;
  activeJob: boolean;
  uncertain: boolean;
  clearPageSelection: () => void;
  file: File | null;
  selectedPages: Set<number>;
  chunkSize: number;
  togglePageSelection: (pageNum: number) => void;
  setZoomPage: React.Dispatch<React.SetStateAction<{ index: number; src: string; } | null>>;
}

export default function SplitterPreview({ fetchingInfo, isFileLoading, docInfo, splitMode, selectAllPages, jobId, activeJob, uncertain, clearPageSelection, file, selectedPages, chunkSize, togglePageSelection, setZoomPage }: Props) {
  return (<ToolStack gap={16}>
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: "16px", minHeight: "480px" }}>
      {/* Preview Panel Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--color-ash)", paddingBottom: "12px", flexWrap: "wrap", gap: "8px" }}>
        <div className={styles.row8}>
          <Eye size={17} className={styles.textBlue} />
          <h3 className={styles.title15NoMargin}>
            Pratinjau Halaman Dokumen
          </h3>
          {(fetchingInfo || isFileLoading) && (
            <span className="badge badge-pending animate-fade-in" style={{ fontSize: "var(--text-caption)", display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Menyiapkan Halaman...
            </span>
          )}
        </div>

        {docInfo && docInfo.total_pages > 0 && !fetchingInfo && !isFileLoading && splitMode === "extract_range" && (
          <div className={styles.actions6}>
            <button className="btn btn-secondary btn-sm" onClick={selectAllPages} disabled={!!jobId || activeJob || uncertain}>
              Pilih Semua
            </button>
            <button className="btn btn-secondary btn-sm" onClick={clearPageSelection} disabled={!!jobId || activeJob || uncertain}>
              Bersihkan
            </button>
          </div>
        )}
      </div>

      {/* Preview Content */}
      {!file ? (
        /* Empty Preview State */
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "60px 20px",
            textAlign: "center",
            flex: 1,
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: "50%",
              background: "var(--color-canvas-white)",
              border: "1px solid var(--color-ash)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--color-graphite)",
              marginBottom: "16px",
            }}
          >
            <FileText size={28} />
          </div>
          <h4 style={{ fontSize: "var(--text-body-lg)", fontWeight: 500, color: "var(--color-midnight-ink)", marginBottom: "4px" }}>
            Belum Ada Dokumen yang Dipilih
          </h4>
          <p style={{ fontSize: "var(--text-body-sm)", color: "var(--color-graphite)", maxWidth: "340px" }}>
            Unggah berkas PDF atau Word (.docx) pada panel kiri untuk melihat pratinjau halaman visual di sini.
          </p>
        </div>
      ) : (fetchingInfo || isFileLoading) ? (
        /* Shimmer Loading Previews Synchronized with Upload */
        <div className="animate-fade-in" style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "8px 0" }}>
          <div
            style={{
              padding: "12px 16px",
              borderRadius: "var(--radius-cardssmall)",
              background: "var(--color-active-blue)",
              border: "1px solid color-mix(in srgb, var(--color-electric-blue) 20%, transparent)",
              fontSize: "var(--text-body-sm)",
              color: "var(--color-electric-blue)",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            <span>Sedang membaca berkas dan merender pratinjau visual halaman...</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: "12px" }}>
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="skeleton"
                style={{ height: 180, borderRadius: "var(--radius-cards)" }}
              />
            ))}
          </div>
        </div>
      ) : docInfo && docInfo.thumbnails && docInfo.thumbnails.length > 0 ? (
        /* Rendered Page Thumbnail Grid */
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))",
            gap: "16px",
            maxHeight: "680px",
            overflowY: "auto",
            padding: "4px",
          }}
        >
          {docInfo.thumbnails.map((thumbSrc, idx) => {
            const pageNum = idx + 1;
            const isSelected = selectedPages.has(pageNum);
            const chunkPart = splitMode === "fixed_interval" ? Math.floor(idx / chunkSize) + 1 : null;

            return (
              <div
                key={pageNum}
                onClick={() => togglePageSelection(pageNum)}
                style={{
                  position: "relative",
                  background: "var(--color-canvas-white)",
                  borderRadius: "var(--radius-cards)",
                  border: isSelected && splitMode === "extract_range"
                    ? "2px solid var(--color-electric-blue)"
                    : "1px solid var(--color-ash)",
                  boxShadow: isSelected && splitMode === "extract_range"
                    ? "0 0 0 2px var(--color-active-blue)"
                    : "var(--shadow-subtle)",
                  cursor: splitMode === "extract_range" && !jobId ? "pointer" : "default",
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                  transition: "var(--transition-fast)",
                }}
              >
                {/* Page Tag Header */}
                <div
                  style={{
                    padding: "4px 8px",
                    background: isSelected && splitMode === "extract_range"
                      ? "var(--color-electric-blue)"
                      : "var(--color-canvas-white)",
                    color: isSelected && splitMode === "extract_range"
                      ? "var(--color-canvas-white)"
                      : "var(--color-midnight-ink)",
                    fontSize: "var(--text-caption)",
                    fontWeight: 500,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    borderBottom: "1px solid var(--color-ash)",
                  }}
                >
                  <span>Hal {pageNum}</span>
                  {splitMode === "extract_range" && (
                    <span
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: "50%",
                        background: isSelected ? "var(--color-canvas-white)" : "transparent",
                        border: `1px solid ${isSelected ? "var(--color-electric-blue)" : "var(--color-smoke)"}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {isSelected && <Check size={10} className={styles.textBlue} />}
                    </span>
                  )}
                  {splitMode === "fixed_interval" && chunkPart && (
                    <span style={{ fontSize: "var(--text-caption)", color: "var(--color-graphite)" }}>
                      Bagian {chunkPart}
                    </span>
                  )}
                </div>

                {/* Thumbnail Image */}
                <div
                  style={{
                    width: "100%",
                    height: "155px",
                    position: "relative",
                    background: "var(--color-paper-mist)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                  }}
                >
                  <img
                    src={thumbSrc}
                    alt={`Halaman ${pageNum}`}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "contain",
                    }}
                  />

                  {/* Zoom Inspect Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setZoomPage({ index: pageNum, src: thumbSrc });
                    }}
                    title="Perbesar Pratinjau"
                    aria-label={`Perbesar pratinjau halaman ${pageNum}`}
                    style={{
                      position: "absolute",
                      bottom: "6px",
                      right: "6px",
                      background: "color-mix(in srgb, var(--color-midnight-ink) 70%, transparent)",
                      color: "white",
                      width: 24,
                      height: 24,
                      borderRadius: "var(--radius-cardssmall)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: 0.85,
                    }}
                  >
                    <Maximize2 size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Fallback if thumbnails not rendered */
        <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--color-graphite)" }}>
          <p className={styles.text13}>Dokumen memiliki {docInfo?.total_pages} halaman.</p>
        </div>
      )}
    </div>
  </ToolStack>);
}
