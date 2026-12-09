"use client";
import DownloadLink from "@/components/DownloadLink";
import styles from "@/components/tools/tools.module.css";
import Modal from "@/components/ui/Modal";
import { getDownloadUrl } from "@/lib/api";
import {
  Download,
  Eye,
  X
} from "lucide-react";
import type * as React from "react";

interface Props {
  setIsFullscreen: React.Dispatch<React.SetStateAction<boolean>>;
  outputFileName: string;
  docId: string;
  isPdfOutput: boolean;
  previewUrl: string | undefined;
  isImageOutput: boolean;
}

export default function ConverterFullscreen({ setIsFullscreen, outputFileName, docId, isPdfOutput, previewUrl, isImageOutput }: Props) {
  return (<Modal open onClose={() => setIsFullscreen(false)} aria-label="Pratinjau hasil konversi layar penuh"
    style={{
      padding: 0,
      position: "fixed",
      inset: 0,
      backgroundColor: "var(--color-backdrop-strong)",
      backdropFilter: "blur(8px)",
      zIndex: 99999,
      display: "flex",
      flexDirection: "column",
      animation: "fadeIn 0.2s ease-out",
    }}
  >
    {/* Lightbox Topbar */}
    <div
      style={{
        padding: "16px 24px",
        background: "color-mix(in srgb, var(--color-charcoal) 95%, transparent)",
        color: "var(--color-canvas-white)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        borderBottom: "1px solid color-mix(in srgb, var(--color-canvas-white) 10%, transparent)",
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className={styles.row10}>
        <Eye size={18} color="var(--color-electric-blue)" />
        <span style={{ fontSize: "var(--text-body)", fontWeight: 500 }}>{outputFileName}</span>
      </div>

      <div className={styles.row12}>
        <DownloadLink
          href={getDownloadUrl(docId)}
          download
          className={["btn btn-primary btn-sm", styles.inline6].join(" ")}
        >
          <Download size={14} /> Unduh
        </DownloadLink>
        <button
          data-modal-autofocus
          aria-label="Tutup pratinjau hasil konversi"
          onClick={() => setIsFullscreen(false)}
          style={{
            background: "transparent",
            border: "none",
            color: "var(--color-canvas-white)",
            cursor: "pointer",
            padding: "8px",
            borderRadius: "var(--radius-cardssmall)",
            display: "flex",
          }}
        >
          <X size={20} />
        </button>
      </div>
    </div>

    {/* Lightbox Content Area */}
    <div
      style={{
        flex: 1,
        padding: "20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {isPdfOutput ? (
        <iframe
          src={previewUrl}
          title="Pratinjau PDF Layar Penuh"
          style={{
            width: "90%",
            height: "90%",
            borderRadius: "var(--radius-cardssmall)",
            border: "1px solid color-mix(in srgb, var(--color-canvas-white) 15%, transparent)",
            boxShadow: "none",
          }}
        />
      ) : isImageOutput ? (
        <img
          src={previewUrl}
          alt="Pratinjau Gambar Layar Penuh"
          style={{
            maxWidth: "92%",
            maxHeight: "92%",
            objectFit: "contain",
            borderRadius: "var(--radius-cardssmall)",
            boxShadow: "none",
          }}
        />
      ) : null}
    </div>
  </Modal>);
}
