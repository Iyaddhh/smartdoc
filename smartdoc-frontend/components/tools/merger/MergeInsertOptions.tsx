"use client";
import FileUpload from "@/components/FileUpload";
import { ToolStack } from "@/components/tools/ToolLayout";
import styles from "@/components/tools/tools.module.css";
import { Loader2,
  AlertCircle,
  Combine
} from "lucide-react";
import type * as React from "react";

type InsertPos = "start" | "end" | "custom";

interface Props {
  mainDoc: File | null;
  mainDocPages: number;
  handleMainDocSelect: NonNullable<React.ComponentProps<typeof FileUpload>["onFileSelected"]>;
  setMainDoc: React.Dispatch<React.SetStateAction<File | null>>;
  resetProcess: () => boolean;
  isSubmitting: boolean;
  jobId: string | null;
  activeJob: boolean;
  uncertain: boolean;
  fetchingMainInfo: boolean;
  handleInsertDocSelect: (f: File) => void;
  setInsertDoc: React.Dispatch<React.SetStateAction<File | null>>;
  insertDoc: File | null;
  setInsertPos: React.Dispatch<React.SetStateAction<InsertPos>>;
  insertPos: InsertPos;
  afterPage: number;
  setAfterPage: React.Dispatch<React.SetStateAction<number>>;
  customTitle: string;
  setCustomTitle: React.Dispatch<React.SetStateAction<string>>;
  submitError: string | null;
  handleProcess: () => Promise<void>;
}

export default function MergeInsertOptions({ mainDoc, mainDocPages, handleMainDocSelect, setMainDoc, resetProcess, isSubmitting, jobId, activeJob, uncertain, fetchingMainInfo, handleInsertDocSelect, setInsertDoc, insertDoc, setInsertPos, insertPos, afterPage, setAfterPage, customTitle, setCustomTitle, submitError, handleProcess }: Props) {
  return (<>
    {/* Step 1: Main Document */}
    <ToolStack className="card" gap={14}>
      <div className={styles.rowBetween}>
        <h3 className={styles.title15}>
          1. Dokumen Utama (Main Document)
        </h3>
        {mainDoc && (
          <span className={["badge badge-done", styles.text11].join(" ")}>
            {mainDocPages} Halaman
          </span>
        )}
      </div>

      <FileUpload
        accept=".pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png"
        maxSizeMB={50}
        onFileSelected={handleMainDocSelect}
        onFileClear={() => { setMainDoc(null); resetProcess(); }}
        disabled={isSubmitting || !!jobId || activeJob || uncertain}
      />

      {fetchingMainInfo && (
        <div style={{ fontSize: "var(--text-body-sm)", color: "var(--color-graphite)", display: "flex", alignItems: "center", gap: "8px" }}>
          <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Menghitung total halaman dokumen...
        </div>
      )}
    </ToolStack>

    {/* Step 2: Document to Insert */}
    <ToolStack className="card" gap={14}>
      <h3 className={styles.title15}>
        2. Dokumen yang Ingin Disisipkan
      </h3>
      <p style={{ fontSize: "var(--text-body-sm)", color: "var(--color-graphite)", marginTop: "-8px" }}>
        Unggah berkas lampiran, cover depan, lembar pengesahan, atau dokumen lain.
      </p>

      <FileUpload
        accept=".pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png"
        maxSizeMB={50}
        onFileSelected={handleInsertDocSelect}
        onFileClear={() => { setInsertDoc(null); resetProcess(); }}
        disabled={isSubmitting || !!jobId || activeJob || uncertain}
      />
    </ToolStack>

    {/* Step 3: Insertion Position Options */}
    {mainDoc && insertDoc && (
      <ToolStack className="card animate-fade-in" gap={16}>
        <h3 className={styles.title15}>
          3. Posisi Penyisipan Dokumen
        </h3>

        <ToolStack gap={10}>
          {/* Option 1: Start (Di Awal) */}
          <div
            onClick={() => !jobId && setInsertPos("start")}
            style={{
              padding: "12px 16px",
              borderRadius: "var(--radius-inputs)",
              border: `1px solid ${insertPos === "start" ? "var(--color-electric-blue)" : "var(--color-ash)"}`,
              background: insertPos === "start" ? "var(--color-canvas-white)" : "var(--color-canvas-white)",
              cursor: jobId ? "default" : "pointer",
              transition: "var(--transition-fast)",
            }}
          >
            <div className={styles.choiceHeadingCompact}>
              <input
                type="radio"
                name="insertPos"
                aria-label="Di Awal Dokumen (Prepend / Cover Depan)"
                checked={insertPos === "start"}
                onChange={() => setInsertPos("start")}
                disabled={!!jobId || activeJob || uncertain}
              />
              <span className={styles.choiceTitle}>
                Di Awal Dokumen (Prepend / Cover Depan)
              </span>
            </div>
            <p className={styles.choiceHintCompact}>
              Dokumen sisipan akan diletakkan di halaman pertama sebelum dokumen utama.
            </p>
          </div>

          {/* Option 2: End (Di Akhir) */}
          <div
            onClick={() => !jobId && setInsertPos("end")}
            style={{
              padding: "12px 16px",
              borderRadius: "var(--radius-inputs)",
              border: `1px solid ${insertPos === "end" ? "var(--color-electric-blue)" : "var(--color-ash)"}`,
              background: insertPos === "end" ? "var(--color-canvas-white)" : "var(--color-canvas-white)",
              cursor: jobId ? "default" : "pointer",
              transition: "var(--transition-fast)",
            }}
          >
            <div className={styles.choiceHeadingCompact}>
              <input
                type="radio"
                name="insertPos"
                aria-label="Di Akhir Dokumen (Append / Lampiran Belakang)"
                checked={insertPos === "end"}
                onChange={() => setInsertPos("end")}
                disabled={!!jobId || activeJob || uncertain}
              />
              <span className={styles.choiceTitle}>
                Di Akhir Dokumen (Append / Lampiran Belakang)
              </span>
            </div>
            <p className={styles.choiceHintCompact}>
              Dokumen sisipan akan diletakkan setelah halaman terakhir dokumen utama.
            </p>
          </div>

          {/* Option 3: Custom Page (Di Antara Halaman Tertentu) */}
          <div
            onClick={() => !jobId && setInsertPos("custom")}
            style={{
              padding: "12px 16px",
              borderRadius: "var(--radius-inputs)",
              border: `1px solid ${insertPos === "custom" ? "var(--color-electric-blue)" : "var(--color-ash)"}`,
              background: insertPos === "custom" ? "var(--color-canvas-white)" : "var(--color-canvas-white)",
              cursor: jobId ? "default" : "pointer",
              transition: "var(--transition-fast)",
            }}
          >
            <div className={styles.choiceHeadingCompact}>
              <input
                type="radio"
                name="insertPos"
                aria-label="Kustom (Di Antara Halaman Tertentu)"
                checked={insertPos === "custom"}
                onChange={() => setInsertPos("custom")}
                disabled={!!jobId || activeJob || uncertain}
              />
              <span className={styles.choiceTitle}>
                Kustom (Di Antara Halaman Tertentu)
              </span>
            </div>
            <p className={styles.choiceHintCompact}>
              Sisipkan dokumen di tengah-tengah halaman yang Anda tentukan.
            </p>

            {insertPos === "custom" && (
              <div style={{ marginTop: "12px", marginLeft: "24px", display: "flex", alignItems: "center", gap: "8px" }}>
                <label htmlFor="merge-after-page" style={{ fontSize: "var(--text-body-sm)", color: "var(--color-midnight-ink)" }}>Sisipkan setelah Halaman ke-</label>
                <input
                  type="number"
                  id="merge-after-page"
                  className="input"
                  min={1}
                  max={mainDocPages}
                  value={afterPage}
                  onChange={(e) => setAfterPage(Math.max(1, Math.min(mainDocPages, parseInt(e.target.value) || 1)))}
                  disabled={!!jobId || activeJob || uncertain}
                  style={{ width: "65px", height: "32px", textAlign: "center", padding: "4px" }}
                />
                <span className={styles.text12Muted}>
                  (dari {mainDocPages} halaman)
                </span>
              </div>
            )}
          </div>
        </ToolStack>

        {/* Output Name Input */}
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
              placeholder="cth: Laporan_Gabungan"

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
            onClick={handleProcess}
            disabled={isSubmitting || activeJob || uncertain}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Memproses Penyisipan...
              </>
            ) : (
              <>
                <Combine size={16} /> Sisipkan & Gabungkan Dokumen
              </>
            )}
          </button>
        )}
      </ToolStack>
    )}
  </>);
}
