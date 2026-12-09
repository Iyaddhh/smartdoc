"use client";
import { ToolStack } from "@/components/tools/ToolLayout";
import styles from "@/components/tools/tools.module.css";
import { DocumentInfo } from "@/lib/api";
import { Loader2,
  AlertCircle,
  Scissors
} from "lucide-react";
import type * as React from "react";

type SplitMode = "extract_range" | "fixed_interval" | "all_single";

interface Props {
  isFileLoading: boolean;
  jobId: string | null;
  setSplitMode: React.Dispatch<React.SetStateAction<SplitMode>>;
  splitMode: SplitMode;
  activeJob: boolean;
  uncertain: boolean;
  rangeExpression: string;
  setRangeExpression: React.Dispatch<React.SetStateAction<string>>;
  selectedPages: Set<number>;
  outputFormat: "pdf" | "docx";
  setOutputFormat: React.Dispatch<React.SetStateAction<"pdf" | "docx">>;
  docInfo: DocumentInfo | null;
  chunkSize: number;
  setChunkSize: React.Dispatch<React.SetStateAction<number>>;
  submitError: string | null;
  handleProcess: () => Promise<void>;
  isSubmitting: boolean;
}

export default function SplitterOptions({ isFileLoading, jobId, setSplitMode, splitMode, activeJob, uncertain, rangeExpression, setRangeExpression, selectedPages, outputFormat, setOutputFormat, docInfo, chunkSize, setChunkSize, submitError, handleProcess, isSubmitting }: Props) {
  return (<div className="card animate-fade-in" style={{ display: "flex", flexDirection: "column", gap: "16px", opacity: isFileLoading ? 0.6 : 1 }}>
    <div className={styles.rowBetween}>
      <h3 className={styles.title15NoMargin}>
        2. Metode Pemisahan
      </h3>
      {isFileLoading && (
        <span className={styles.loadingHint}>
          <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Menyiapkan...
        </span>
      )}
    </div>

    {/* Mode Selector Cards */}
    <ToolStack gap={10}>
      {/* Mode 1: Extract Range */}
      <div
        onClick={() => !jobId && !isFileLoading && setSplitMode("extract_range")}
        style={{
          padding: "16px",
          borderRadius: "var(--radius-inputs)",
          border: `1px solid ${splitMode === "extract_range" ? "var(--color-electric-blue)" : "var(--color-ash)"}`,
          background: splitMode === "extract_range" ? "var(--color-canvas-white)" : "var(--color-canvas-white)",
          cursor: (jobId || isFileLoading) ? "default" : "pointer",
          transition: "var(--transition-fast)",
        }}
      >
        <div className={styles.choiceHeading}>
          <input
            type="radio"
            name="splitMode"
            aria-label="Ekstrak Halaman Pilihan"
            checked={splitMode === "extract_range"}
            onChange={() => setSplitMode("extract_range")}
            disabled={!!jobId || isFileLoading || activeJob || uncertain}
          />
          <span className={styles.title14}>
            Ekstrak Halaman Pilihan
          </span>
        </div>
        <p className={styles.choiceHint}>
          Klik halaman pada panel pratinjau di samping atau masukkan rentang angka.
        </p>

        {splitMode === "extract_range" && (
          <div style={{ marginTop: "12px", marginLeft: "24px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <div>
              <label htmlFor="split-page-range" className={styles.fieldLabel}>
                Rentang Halaman Terpilih:
              </label>
              <input
                className="input input--compact"
                id="split-page-range"
                placeholder="cth: 1-3, 5, 8-10"
                value={rangeExpression}
                onChange={(e) => setRangeExpression(e.target.value)}
                disabled={!!jobId || isFileLoading || activeJob || uncertain}
                style={{ height: "36px" }}
              />
              <span style={{ fontSize: "var(--text-caption)", color: "var(--color-graphite)", marginTop: "2px", display: "block" }}>
                {selectedPages.size > 0
                  ? `${selectedPages.size} halaman terpilih (${Array.from(selectedPages).join(", ")})`
                  : "Belum ada halaman yang dipilih."}
              </span>
            </div>

            {/* Format Output */}
            <div>
              <span id="split-output-label" className={styles.fieldLabel}>
                Format Berkas Hasil:
              </span>
              <div role="group" aria-labelledby="split-output-label" style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  className={`btn btn-sm ${outputFormat === "pdf" ? "btn-primary" : "btn-secondary"}`}
                  aria-pressed={outputFormat === "pdf"}
                  onClick={() => setOutputFormat("pdf")}
                  disabled={!!jobId || isFileLoading || activeJob || uncertain}
                >
                  PDF
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${outputFormat === "docx" ? "btn-primary" : "btn-secondary"}`}
                  aria-pressed={outputFormat === "docx"}
                  onClick={() => setOutputFormat("docx")}
                  disabled={!!jobId || isFileLoading || activeJob || uncertain}
                >
                  Word (.docx)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mode 2: Fixed Interval Chunks */}
      <div
        onClick={() => !jobId && !isFileLoading && setSplitMode("fixed_interval")}
        style={{
          padding: "16px",
          borderRadius: "var(--radius-inputs)",
          border: `1px solid ${splitMode === "fixed_interval" ? "var(--color-electric-blue)" : "var(--color-ash)"}`,
          background: splitMode === "fixed_interval" ? "var(--color-canvas-white)" : "var(--color-canvas-white)",
          cursor: (jobId || isFileLoading) ? "default" : "pointer",
          transition: "var(--transition-fast)",
        }}
      >
        <div className={styles.choiceHeading}>
          <input
            type="radio"
            name="splitMode"
            aria-label="Pecah per Rentang Tetap"
            checked={splitMode === "fixed_interval"}
            onChange={() => setSplitMode("fixed_interval")}
            disabled={!!jobId || isFileLoading || activeJob || uncertain}
          />
          <span className={styles.title14}>
            Pecah per Rentang Tetap
          </span>
        </div>
        <p className={styles.choiceHint}>
          Bagi dokumen menjadi potongan berkas terpisah setiap *N* halaman.
        </p>

        {splitMode === "fixed_interval" && (
          <div style={{ marginTop: "12px", marginLeft: "24px", display: "flex", alignItems: "center", gap: "8px" }}>
            <label htmlFor="split-chunk-size" className={styles.text13Ink}>Pecah setiap</label>
            <input
              type="number"
              id="split-chunk-size"
              className="input"
              min={1}
              max={docInfo?.total_pages || 100}
              value={chunkSize}
              onChange={(e) => setChunkSize(Math.max(1, parseInt(e.target.value) || 1))}
              disabled={!!jobId || isFileLoading || activeJob || uncertain}
              style={{ width: "70px", height: "34px", textAlign: "center", padding: "4px" }}
            />
            <span className={styles.text13Ink}>halaman</span>
            {docInfo && (
              <span className={styles.captionMuted}>
                (~{Math.ceil(docInfo.total_pages / chunkSize)} berkas dalam .zip)
              </span>
            )}
          </div>
        )}
      </div>

      {/* Mode 3: All Single Pages */}
      <div
        onClick={() => !jobId && !isFileLoading && setSplitMode("all_single")}
        style={{
          padding: "16px",
          borderRadius: "var(--radius-inputs)",
          border: `1px solid ${splitMode === "all_single" ? "var(--color-electric-blue)" : "var(--color-ash)"}`,
          background: splitMode === "all_single" ? "var(--color-canvas-white)" : "var(--color-canvas-white)",
          cursor: (jobId || isFileLoading) ? "default" : "pointer",
          transition: "var(--transition-fast)",
        }}
      >
        <div className={styles.choiceHeading}>
          <input
            type="radio"
            name="splitMode"
            aria-label="Pecah Semua Halaman Tunggal"
            checked={splitMode === "all_single"}
            onChange={() => setSplitMode("all_single")}
            disabled={!!jobId || isFileLoading || activeJob || uncertain}
          />
          <span className={styles.title14}>
            Pecah Semua Halaman Tunggal
          </span>
        </div>
        <p className={styles.choiceHint}>
          Setiap halaman dipisah menjadi 1 file PDF mandiri dan dikemas dalam arsip ZIP.
        </p>
      </div>
    </ToolStack>

    {submitError && (
      <div className="alert alert-error animate-fade-in">
        <AlertCircle size={15} className={styles.noShrink} />
        <span>{submitError}</span>
      </div>
    )}

    {/* Action Button */}
    {!jobId && (
      <button
        className={["btn btn-primary btn-lg", styles.fullWidthTop].join(" ")}
        onClick={handleProcess}
        disabled={isSubmitting || isFileLoading || activeJob || uncertain}
      >
        {isFileLoading ? (
          <>
            <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Menyiapkan Berkas...
          </>
        ) : isSubmitting ? (
          <>
            <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Menyiapkan Pemisahan...
          </>
        ) : (
          <>
            <Scissors size={16} /> Pisahkan Dokumen
          </>
        )}
      </button>
    )}
  </div>);
}
