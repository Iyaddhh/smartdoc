"use client";
import DownloadLink from "@/components/DownloadLink";
import styles from "@/components/tools/tools.module.css";
import { DocumentItem, getDownloadUrl } from "@/lib/api";
import { formatBytes } from "@/lib/format";
import {
  Archive, ArrowRight,
  Download,
  ExternalLink,
  Eye, FileImage, FileSpreadsheet, FileText, Maximize2, Presentation, RefreshCw
} from "lucide-react";
import Link from "next/link";
import type * as React from "react";

function getFormatIcon(ext: string) {
  const cleanExt = ext.replace(".", "").toLowerCase();
  if (cleanExt === "pdf") return <FileText size={20} className={styles.textError} />;
  if (["doc", "docx"].includes(cleanExt)) return <FileText size={20} className={styles.textBlue} />;
  if (["xls", "xlsx"].includes(cleanExt)) return <FileSpreadsheet size={20} className={styles.textSuccess} />;
  if (["ppt", "pptx"].includes(cleanExt)) return <Presentation size={20} className={styles.textWarning} />;
  if (["jpg", "jpeg", "png"].includes(cleanExt)) return <FileImage size={20} className={styles.textBlue} />;
  if (cleanExt === "zip") return <Archive size={20} className={styles.textBlue} />;
  return <FileText size={20} className={styles.textInk} />;
}

interface Props {
  outputExt: string;
  isPdfOutput: boolean;
  isImageOutput: boolean;
  previewUrl: string | undefined;
  setIsFullscreen: React.Dispatch<React.SetStateAction<boolean>>;
  isZipOutput: boolean;
  isDocxOutput: boolean;
  files: File[];
  primaryFile: File;
  totalInputSize: number;
  outputFileName: string;
  docDetails: DocumentItem | null;
  docId: string;
  resetAll: () => void;
}

export default function ConverterResult({ outputExt, isPdfOutput, isImageOutput, previewUrl, setIsFullscreen, isZipOutput, isDocxOutput, files, primaryFile, totalInputSize, outputFileName, docDetails, docId, resetAll }: Props) {
  return (<div
    className="animate-fade-in"
    style={{
      maxWidth: "840px",
      margin: "0 auto",
      width: "100%",
      display: "flex",
      flexDirection: "column",
      gap: "24px",
    }}
  >
    {/* Interactive Document Preview Container */}
    <div
      className="card"
      style={{
        padding: "var(--card-padding)",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        overflow: "hidden",
      }}
    >
      {/* Preview Toolbar Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
          paddingBottom: "12px",
          borderBottom: "1px solid var(--color-ash)",
        }}
      >
        <div className={[styles.row8, styles.wrapRow].join(" ")}>
          <Eye size={17} className={styles.textBlue} />
          <span className={styles.title14}>
            Pratinjau Hasil Dokumen
          </span>
          <span
            style={{
              fontSize: "var(--text-caption)",
              fontWeight: 500,
              padding: "2px 8px",
              borderRadius: "var(--radius-cardssmall)",
              background: "var(--color-canvas-white)",
              color: "var(--color-graphite)",
              border: "1px solid var(--color-ash)",
            }}
          >
            .{outputExt.toUpperCase()}
          </span>
        </div>

        <div className={[styles.row8, styles.wrapRow].join(" ")}>
          {(isPdfOutput || isImageOutput) && (
            <>
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={["btn btn-secondary btn-sm", styles.inlineCaption].join(" ")}

                title="Buka pratinjau di tab browser baru"
              >
                <ExternalLink size={13} /> Buka di Tab Baru
              </a>
              <button
                type="button"
                onClick={() => setIsFullscreen(true)}
                className={["btn btn-secondary btn-sm", styles.inlineCaption].join(" ")}

                title="Tampilkan pratinjau layar penuh"
              >
                <Maximize2 size={13} /> Layar Penuh
              </button>
            </>
          )}
        </div>
      </div>

      {/* Preview Frame Viewports */}
      {isPdfOutput ? (
        <div
          style={{
            width: "100%",
            height: "520px",
            borderRadius: "var(--radius-cardssmall)",
            overflow: "hidden",
            border: "1px solid var(--color-ash)",
            background: "var(--color-graphite)",
            boxShadow: "none",
          }}
        >
          <iframe
            src={previewUrl ? `${previewUrl}#toolbar=1&navpanes=0` : undefined}
            title="Pratinjau Dokumen PDF"
            style={{ width: "100%", height: "100%", border: "none" }}
          />
        </div>
      ) : isImageOutput ? (
        <div
          style={{
            width: "100%",
            minHeight: "300px",
            maxHeight: "480px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "var(--color-canvas-white)",
            borderRadius: "var(--radius-cardssmall)",
            padding: "16px",
            border: "1px solid var(--color-ash)",
            overflow: "hidden",
          }}
        >
          <img
            src={previewUrl}
            alt="Pratinjau Gambar Hasil Konversi"
            style={{
              maxWidth: "100%",
              maxHeight: "440px",
              objectFit: "contain",
              borderRadius: "var(--radius-cardssmall)",
              boxShadow: "none",
            }}
          />
        </div>
      ) : isZipOutput ? (
        <div
          className={styles.uploadPlaceholder}
        >
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "var(--radius-large-cards)",
              background: "var(--color-active-blue)",
              color: "var(--color-electric-blue)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Archive size={28} />
          </div>
          <div>
            <h4 className={styles.title15NoMargin}>
              Arsip Gambar Multi-Halaman (.ZIP)
            </h4>
            <p className={styles.description}>
              Semua halaman PDF telah berhasil dirender menjadi berkas gambar beresolusi tinggi dan dikemas ke dalam arsip ZIP siap diekstrak.
            </p>
          </div>
        </div>
      ) : isDocxOutput ? (
        <div
          className={styles.uploadPlaceholder}
        >
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "var(--radius-large-cards)",
              background: "var(--color-canvas-white)",
              color: "var(--color-electric-blue)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <FileText size={28} />
          </div>
          <div>
            <h4 className={styles.title15NoMargin}>
              Dokumen Microsoft Word (.DOCX)
            </h4>
            <p className={styles.description}>
              Berkas Word hasil konversi siap dibuka dan diedit secara penuh menggunakan Microsoft Word, Google Docs, atau LibreOffice Writer.
            </p>
          </div>
        </div>
      ) : null}

      {/* Comparison Details Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))",
          gap: "12px",
          marginTop: "4px",
        }}
      >
        {/* Box 1: File Asal */}
        <div
          className={styles.fileSummary}
        >
          <div className={styles.noShrink}>
            {files.length > 1 ? <FileImage size={20} className={styles.textBlue} /> : primaryFile ? getFormatIcon(primaryFile.name) : <FileText size={20} />}
          </div>
          <div className={styles.minWidth0}>
            <span className={styles.fileLabel}>
              Berkas Sumber (Asal)
            </span>
            <p className={styles.fileName}>
              {files.length > 1 ? `${files.length} Berkas Gambar` : primaryFile?.name || "Dokumen Sumber"}
            </p>
            <span className={styles.caption}>
              {formatBytes(totalInputSize)}
            </span>
          </div>
        </div>

        {/* Box 2: File Hasil */}
        <div
          className={styles.fileSummary}
        >
          <div className={styles.noShrink}>{getFormatIcon(outputFileName)}</div>
          <div className={styles.minWidth0}>
            <span className={styles.fileLabel}>
              Berkas Hasil Konversi
            </span>
            <p className={styles.fileName}>
              {outputFileName}
            </p>
            <span className={styles.caption}>
              {docDetails?.output_size ? formatBytes(docDetails.output_size) : "Optimal"}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Actions Toolbar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
          paddingTop: "12px",
          borderTop: "1px solid var(--color-ash)",
        }}
      >
        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
          <DownloadLink
            href={getDownloadUrl(docId)}
            download
            className={["btn btn-primary btn-lg", styles.inline8].join(" ")}
          >
            <Download size={18} /> Unduh Berkas Hasil
          </DownloadLink>
          <button
            type="button"
            className={["btn btn-secondary btn-lg", styles.inline8].join(" ")}
            onClick={resetAll}
          >
            <RefreshCw size={16} /> Konversi Dokumen Lain
          </button>
        </div>

        <Link
          href="/riwayat-dokumen"
          style={{
            fontSize: "var(--text-body-sm)",
            fontWeight: 500,
            color: "var(--color-electric-blue)",
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
          }}
        >
          Buka di Riwayat Dokumen <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  </div>);
}
