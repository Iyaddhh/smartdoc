"use client";
import { ToolStack } from "@/components/tools/ToolLayout";
import styles from "@/components/tools/tools.module.css";
import { MAX_DOC_MB } from "@/lib/file-validation";
import { formatBytes } from "@/lib/format";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp, FileImage, Plus,
  Sparkles,
  X
} from "lucide-react";
import type * as React from "react";
import { useEffect, useState } from "react";

function ImageItemPreview({ file }: { file: File }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    // Blob URLs are external resources, created and revoked together in this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSrc(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  return (
    <div
      style={{
        width: "38px",
        height: "38px",
        borderRadius: "var(--radius-cardssmall)",
        overflow: "hidden",
        background: "var(--color-canvas-white)",
        border: "1px solid var(--color-ash)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {src ? (
        <img
          src={src}
          alt={file.name}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      ) : (
        <FileImage size={18} className={styles.textBlue} />
      )}
    </div>
  );
}

interface Props {
  files: File[];
  totalInputSize: number;
  addImageInputRef: React.RefObject<HTMLInputElement | null>;
  isPolling: boolean;
  loading: boolean;
  activeJob: boolean;
  uncertain: boolean;
  resetAll: () => void;
  handleAppendImages: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  handleMoveImage: (index: number, direction: "up" | "down") => void;
  handleRemoveImage: (index: number) => void;
}

export default function ConverterImageBatch({ files, totalInputSize, addImageInputRef, isPolling, loading, activeJob, uncertain, resetAll, handleAppendImages, handleMoveImage, handleRemoveImage }: Props) {
  return (<ToolStack className="card animate-fade-in" gap={14}>
    {/* List Header Toolbar */}
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", borderBottom: "1px solid var(--color-ash)", paddingBottom: "12px" }}>
      <div className={styles.row8}>
        <div
          style={{
            width: "26px",
            height: "26px",
            borderRadius: "var(--radius-cardssmall)",
            background: "var(--color-active-blue)",
            color: "var(--color-electric-blue)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 500,
            fontSize: "var(--text-body-sm)",
          }}
        >
          {files.length}
        </div>
        <div>
          <h4 style={{ fontSize: "var(--text-body)", fontWeight: 500, color: "var(--color-midnight-ink)", margin: 0 }}>
            {files.length} Berkas Gambar Dipilih
          </h4>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "2px", flexWrap: "wrap" }}>
            <span
              style={{
                fontSize: "var(--text-caption)",
                color: totalInputSize > MAX_DOC_MB * 1024 * 1024 ? "var(--clr-error)" : "var(--color-graphite)",
                fontWeight: 500,
              }}
            >
              Total ukuran: <strong>{formatBytes(totalInputSize)}</strong> / 35 MB
            </span>
            {totalInputSize > MAX_DOC_MB * 1024 * 1024 && (
              <span
                style={{
                  fontSize: "var(--text-caption)",
                  fontWeight: 500,
                  padding: "1px 8px",
                  borderRadius: "var(--radius-cardssmall)",
                  background: "var(--clr-error-bg)",
                  color: "var(--clr-error)",
                  border: "1px solid var(--clr-error-border)",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                }}
              >
                <AlertCircle size={11} /> Melebihi Batas
              </span>
            )}
          </div>
        </div>
      </div>

      <div className={styles.row6}>
        {/* Add More Images Button */}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => addImageInputRef.current?.click()}
          disabled={isPolling || loading || activeJob || uncertain}
          style={{ fontSize: "var(--text-body-sm)", display: "inline-flex", alignItems: "center", gap: "4px" }}
        >
          <Plus size={13} /> Tambah Gambar
        </button>
        {/* Clear All */}
        <button
          type="button"
          className={["btn btn-secondary btn-sm", styles.text12Muted].join(" ")}
          onClick={resetAll}
          disabled={isPolling || loading || activeJob || uncertain}

          title="Hapus semua gambar"
        >
          Batal Semua
        </button>
        <input
          ref={addImageInputRef}
          aria-label="Tambahkan gambar untuk konversi"
          type="file"
          accept=".jpg,.jpeg,.png"
          multiple
          onChange={handleAppendImages}
          className={styles.hidden}
        />
      </div>
    </div>

    {/* Reorderable Image Item List */}
    <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "320px", overflowY: "auto", paddingRight: "2px" }}>
      {files.map((imgFile, idx) => (
        <div
          key={`${imgFile.name}-${idx}`}
          className={styles.batchItem}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "8px 12px",
            borderRadius: "var(--radius-cardssmall)",
            background: "var(--color-canvas-white)",
            border: "1px solid var(--color-ash)",
            gap: "12px",
          }}
        >
          <div className={styles.batchItemInfo} style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
            <span
              style={{
                fontSize: "var(--text-caption)",
                fontWeight: 500,
                color: "var(--color-graphite)",
                minWidth: "22px",
                textAlign: "center",
              }}
            >
              #{idx + 1}
            </span>
            <ImageItemPreview file={imgFile} />
            <div className={styles.minWidth0}>
              <p
                style={{
                  fontSize: "var(--text-body-sm)",
                  fontWeight: 500,
                  color: "var(--color-midnight-ink)",
                  margin: 0,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  maxWidth: "240px",
                }}
              >
                {imgFile.name}
              </p>
              <span className={styles.captionMuted}>
                {formatBytes(imgFile.size)}
              </span>
            </div>
          </div>

          {/* Item Actions */}
          <div className={styles.batchItemActions} style={{ display: "flex", alignItems: "center", gap: "4px", flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => handleMoveImage(idx, "up")}
              disabled={idx === 0 || isPolling || loading || activeJob || uncertain}
              className={["btn btn-secondary btn-sm", styles.smallIconButton].join(" ")}
              title="Pindah ke atas"
              aria-label={`Pindahkan ${imgFile.name} ke atas`}
            >
              <ChevronUp size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleMoveImage(idx, "down")}
              disabled={idx === files.length - 1 || isPolling || loading || activeJob || uncertain}
              className={["btn btn-secondary btn-sm", styles.smallIconButton].join(" ")}
              title="Pindah ke bawah"
              aria-label={`Pindahkan ${imgFile.name} ke bawah`}
            >
              <ChevronDown size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleRemoveImage(idx)}
              disabled={isPolling || loading || activeJob || uncertain}
              className={["btn btn-secondary btn-sm", styles.smallIconButton, styles.iconActionDanger].join(" ")}
              title="Hapus gambar ini"
              aria-label={`Hapus ${imgFile.name}`}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        </div>
      ))}
    </div>

    {totalInputSize > MAX_DOC_MB * 1024 * 1024 ? (
      <div
        className="alert alert-error animate-fade-in"
        style={{ padding: "8px 12px", fontSize: "var(--text-body-sm)", display: "flex", alignItems: "center", gap: "8px" }}
      >
        <AlertCircle size={14} className={styles.noShrink} />
        <span>
          Total ukuran seluruh gambar (<strong>{formatBytes(totalInputSize)}</strong>) melebihi batas maksimal <strong>35 MB</strong>. Harap kurangi sebagian gambar.
        </span>
      </div>
    ) : (
      <div
        style={{
          padding: "8px 12px",
          borderRadius: "var(--radius-cardssmall)",
          background: "color-mix(in srgb, var(--color-electric-blue) 6%, transparent)",
          border: "1px dashed color-mix(in srgb, var(--color-electric-blue) 30%, transparent)",
          fontSize: "var(--text-body-sm)",
          color: "var(--color-electric-blue)",
          display: "flex",
          alignItems: "center",
          gap: "8px",
        }}
      >
        <Sparkles size={14} />
        <span>Semua {files.length} gambar akan digabung menjadi 1 file PDF berurutan (Batas total: 35 MB).</span>
      </div>
    )}
  </ToolStack>);
}
