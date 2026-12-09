"use client";
import { ToolStack } from "@/components/tools/ToolLayout";
import styles from "@/components/tools/tools.module.css";
import { formatBytes } from "@/lib/format";
import { Loader2,
  AlertCircle,
  ArrowDownToLine,
  ArrowUpToLine,
  ChevronDown,
  ChevronUp,
  Combine, FileImage, FileSpreadsheet, FileText, Plus, Presentation, Trash2,
  UploadCloud
} from "lucide-react";
import type * as React from "react";

function getFileIcon(filename: string) {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext === "pdf") return <FileText size={18} className={styles.textError} />;
  if (["doc", "docx"].includes(ext || "")) return <FileText size={18} className={styles.textBlue} />;
  if (["xls", "xlsx"].includes(ext || "")) return <FileSpreadsheet size={18} className={styles.textSuccess} />;
  if (["ppt", "pptx"].includes(ext || "")) return <Presentation size={18} className={styles.textWarning} />;
  if (["jpg", "jpeg", "png"].includes(ext || "")) return <FileImage size={18} className={styles.textBlue} />;
  return <FileText size={18} className={styles.textInk} />;
}

interface Props {
  files: File[];
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleAddFiles: (newFileList: FileList | null) => void;
  isSubmitting: boolean;
  jobId: string | null;
  activeJob: boolean;
  uncertain: boolean;
  moveToStart: (index: number) => void;
  moveFileUp: (index: number) => void;
  moveFileDown: (index: number) => void;
  moveToEnd: (index: number) => void;
  removeFile: (index: number) => void;
  customTitle: string;
  setCustomTitle: React.Dispatch<React.SetStateAction<string>>;
  submitError: string | null;
  handleProcess: () => Promise<void>;
}

export default function MergeSequenceOptions({ files, fileInputRef, handleAddFiles, isSubmitting, jobId, activeJob, uncertain, moveToStart, moveFileUp, moveFileDown, moveToEnd, removeFile, customTitle, setCustomTitle, submitError, handleProcess }: Props) {
  return (<>
    <ToolStack className={["card", styles.minWidth0].join(" ")} gap={16}>
      <div className={[styles.rowBetween, styles.wrapRow].join(" ")}>
        <h3 className={styles.title15}>
          Daftar Berkas yang Digabungkan
        </h3>
        {files.length > 0 && (
          <span className={["badge badge-done", styles.text11].join(" ")}>
            {files.length} Berkas
          </span>
        )}
      </div>

      <input
        ref={fileInputRef}
        aria-label="Tambahkan berkas untuk digabungkan"
        type="file"
        multiple
        accept=".pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png"
        className={styles.hidden}
        onChange={(e) => {
          handleAddFiles(e.target.files);
          e.target.value = "";
        }}
        disabled={isSubmitting || !!jobId || activeJob || uncertain}
      />

      {files.length === 0 ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleAddFiles(e.dataTransfer.files);
          }}
          style={{
            border: "2px dashed var(--color-ash)",
            borderRadius: "var(--radius-cards)",
            padding: "48px 24px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            cursor: "pointer",
            background: "var(--color-canvas-white)",
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: "50%",
              background: "var(--color-canvas-white)",
              border: "1px solid var(--color-ash)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--color-electric-blue)",
              marginBottom: "12px",
            }}
          >
            <UploadCloud size={24} />
          </div>
          <p style={{ fontSize: "var(--text-body)", fontWeight: 500, color: "var(--color-midnight-ink)", marginBottom: "4px" }}>
            Pilih atau Tarik Beberapa Berkas ke Sini
          </p>
          <p className={styles.textMutedCompact}>
            Mendukung PDF, Word, Excel, PPTX, dan Gambar.
          </p>
        </div>
      ) : (
        <ToolStack gap={8}>
          {files.map((file, idx) => (
            <div
              key={`${file.name}-${idx}`}
              style={{
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
                padding: "12px 12px",
                background: "var(--color-canvas-white)",
                border: "1px solid var(--color-ash)",
                borderRadius: "var(--radius-inputs)",
              }}
            >
              <span
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: "50%",
                  background: "var(--color-midnight-ink)",
                  color: "var(--color-canvas-white)",
                  fontSize: "var(--text-caption)",
                  fontWeight: 500,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {idx + 1}
              </span>

              <div className={styles.noShrink}>{getFileIcon(file.name)}</div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: "var(--text-body-sm)", fontWeight: 500, color: "var(--color-midnight-ink)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {file.name}
                </p>
                <span className={styles.captionMuted}>{formatBytes(file.size)}</span>
              </div>

              {!jobId && (
                <div className={[styles.wrapRow, styles.sequenceActions].join(" ")} style={{ display: "flex", alignItems: "center", gap: "2px" }}>
                  <button
                    type="button"
                    onClick={() => moveToStart(idx)}
                    disabled={idx === 0 || activeJob || uncertain}
                    title="Pindahkan ke Paling Awal"
                    style={{ padding: "4px", color: idx === 0 ? "var(--color-smoke)" : "var(--color-midnight-ink)", cursor: idx === 0 ? "default" : "pointer" }}
                  >
                    <ArrowUpToLine size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveFileUp(idx)}
                    disabled={idx === 0 || activeJob || uncertain}
                    title="Geser Naik 1 Langkah"
                    style={{ padding: "4px", color: idx === 0 ? "var(--color-smoke)" : "var(--color-midnight-ink)", cursor: idx === 0 ? "default" : "pointer" }}
                  >
                    <ChevronUp size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveFileDown(idx)}
                    disabled={idx === files.length - 1 || activeJob || uncertain}
                    title="Geser Turun 1 Langkah"
                    style={{ padding: "4px", color: idx === files.length - 1 ? "var(--color-smoke)" : "var(--color-midnight-ink)", cursor: idx === files.length - 1 ? "default" : "pointer" }}
                  >
                    <ChevronDown size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveToEnd(idx)}
                    disabled={idx === files.length - 1 || activeJob || uncertain}
                    title="Pindahkan ke Paling Akhir"
                    style={{ padding: "4px", color: idx === files.length - 1 ? "var(--color-smoke)" : "var(--color-midnight-ink)", cursor: idx === files.length - 1 ? "default" : "pointer" }}
                  >
                    <ArrowDownToLine size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    style={{ padding: "4px", color: "var(--clr-error)", cursor: "pointer", marginLeft: "4px" }}
                    title="Hapus Berkas"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              )}
            </div>
          ))}

          {!jobId && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileInputRef.current?.click()}
              style={{ alignSelf: "flex-start", marginTop: "4px" }}
            >
              <Plus size={14} /> Tambah Berkas Lain
            </button>
          )}
        </ToolStack>
      )}
    </ToolStack>

    {files.length > 0 && (
      <ToolStack className={["card animate-fade-in", styles.minWidth0].join(" ")} gap={16}>
        <div>
          <label htmlFor="merge-output-name" className={styles.fieldLabel}>
            Nama Berkas Hasil:
          </label>
          <div className={styles.row8}>
            <input
              className="input input--compact"
              id="merge-output-name"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              disabled={!!jobId || activeJob || uncertain}
              placeholder="cth: Dokumen_Gabungan"

            />
            <span className={styles.text13MutedMedium}>.pdf</span>
          </div>
        </div>

        {submitError && (
          <div className="alert alert-error animate-fade-in">
            <AlertCircle size={15} className={styles.noShrink} />
            <span>{submitError}</span>
          </div>
        )}

        {!jobId && (
          <button
            className={["btn btn-primary btn-lg", styles.fullWidthTop].join(" ")}
            style={{ whiteSpace: "normal" }}
            onClick={handleProcess}
            disabled={isSubmitting || files.length < 2 || activeJob || uncertain}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Menyiapkan Penggabungan...
              </>
            ) : (
              <>
                <Combine size={16} /> Gabungkan {files.length} Berkas Sekarang
              </>
            )}
          </button>
        )}
      </ToolStack>
    )}
  </>);
}
