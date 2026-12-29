"use client";

import { useToolProcess } from "@/hooks/useToolProcess";

import { ToolHeader, ToolPage, ToolResultHeader, ToolStack } from "@/components/tools/ToolLayout";
import styles from "@/components/tools/tools.module.css";

import ToolResultAvailability from "@/components/ToolResultAvailability";

import DownloadLink from "@/components/DownloadLink";

import FeatureGuideModal, { GuideButton } from "@/components/FeatureGuideModal";
import FileUpload from "@/components/FileUpload";
import ProcessingModal from "@/components/ProcessingModal";
import ProcessRecovery from "@/components/ProcessRecovery";
import { getDownloadUrl, watermarkDocument } from "@/lib/api";
import { Info, Loader2,
  AlertCircle,
  Download,
  Eye,
  EyeOff,
  Lock,
  RotateCcw,
  ShieldCheck,
  Type,
} from "lucide-react";
import Link from "next/link";
import { use, useState } from "react";
import SourceResultCard, { useSourceResult } from "@/components/tools/SourceResultCard";
import WatermarkPresets from "@/components/tools/watermark/WatermarkPresets";
import { readSourceParam } from "@/lib/result-chain";

const PRESET_TEXTS = ["RAHASIA", "CONFIDENTIAL", "DRAFT", "SALINAN RESMI", "SAMPLE"];

const COLOR_OPTIONS = [
  { label: "Slate Gray", hex: "#64748b" },
  { label: "Crimson Red", hex: "#ef4444" },
  { label: "Sky Blue", hex: "#0284c7" },
  { label: "Forest Green", hex: "#059669" },
];

export default function WatermarkPage({ searchParams }: { searchParams: Promise<{ source?: string | string[] }> }) {
  const initialSource = readSourceParam(use(searchParams).source);
  const [sourceId, setSourceId] = useState<string | null>(initialSource);
  const [sourceState, retrySource] = useSourceResult(sourceId);
  const sourceReady = Boolean(sourceId) && sourceState.status === "ready";
  const sourceName = sourceState.status === "ready" ? sourceState.document.custom_name || undefined : undefined;
  const [file, setFile] = useState<File | null>(null);

  // Watermark Settings
  const [enableWatermark, setEnableWatermark] = useState(true);
  const [watermarkText, setWatermarkText] = useState("CONFIDENTIAL");
  const [opacity, setOpacity] = useState(0.25);
  const [angle, setAngle] = useState(45);
  const fontSize = 44;
  const [colorHex, setColorHex] = useState("#64748b");

  // Security / Password Settings
  const [enablePassword, setEnablePassword] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Job status
  const [isFileLoading, setIsFileLoading] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const process = useToolProcess({
    successMessage: () => !enableWatermark && enablePassword ? "Dokumen berhasil dikunci dengan kata sandi!" : "Watermark & keamanan dokumen berhasil diterapkan!",
  });
  const { jobId, documentId: documentId, doneJob, loading: isSubmitting, error: submitError, setError: setSubmitError,
    job, isPolling, pollError, elapsedSeconds, retry: retryPolling, activeJob, uncertain } = process;

  const isDone = doneJob?.status === "done";

  const handleFileSelect = (f: File) => {
    setFile(f);
    process.reset();

    setSubmitError(null);
  };

  const handleProcess = async () => {
    if (!sourceReady && !file) return;
    const finalWatermarkText = enableWatermark ? watermarkText.trim() : "";
    if (!finalWatermarkText && (!enablePassword || !password)) {
      setSubmitError("Harap aktifkan teks watermark atau masukkan kata sandi penguncian."); return;
    }
    await process.start(() => watermarkDocument({
      file: sourceReady ? null : file, sourceResultId: sourceReady ? sourceId : null, watermarkText: finalWatermarkText || undefined,
      opacity, angle, fontSize, colorHex, password: enablePassword && password ? password : undefined
    }));
  };

  const handleReset = () => {
    process.reset();
    setFile(null);

    setSubmitError(null);
    setPassword("");
    setEnablePassword(false);
    setEnableWatermark(true);
  };

  return (
    <ToolPage>
      {/* Header */}
      <ToolHeader title="Watermark & sandi" description="Tambahkan tanda air dan perlindungan kata sandi pada dokumen." actions={<GuideButton onClick={() => setShowGuide(true)} />} />
      <ToolResultAvailability documentId={documentId} done={isDone} />
      {uncertain && <ProcessRecovery />}

      <div className={["grid-2", styles.alignStart].join(" ")}>
        {/* Left Column: Configuration Controls */}
        <ToolStack gap={20}>
          {/* Step 1: Upload */}
          <ToolStack className="card" gap={16}>
            <h3 className={styles.title15}>
              1. Unggah Berkas
            </h3>
            {sourceId ? <SourceResultCard state={sourceState} onRetry={retrySource} onClear={() => { setSourceId(null); process.reset(); }} disabled={isSubmitting || activeJob} /> : <FileUpload
              accept=".pdf,.docx"
              maxSizeMB={50}
              onFileSelected={handleFileSelect}
              onFileClear={handleReset}
              onLoadingChange={setIsFileLoading}
              disabled={isSubmitting || !!jobId || activeJob || uncertain}
            />}
          </ToolStack>

          {/* Step 2: Watermark Options */}
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "16px", opacity: isFileLoading ? 0.6 : 1 }}>
            <div className={styles.rowBetween}>
              <div className={styles.row8}>
                <Type size={16} className={styles.textBlue} />
                <h3 className={styles.title15NoMargin}>
                  2. Pengaturan Cap Air (Watermark)
                </h3>
              </div>
              <div className={styles.row10}>
                {isFileLoading && (
                  <span className={styles.loadingHint}>
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Menyiapkan...
                  </span>
                )}
                <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "var(--text-body-sm)", cursor: "pointer", color: "var(--color-midnight-ink)", fontWeight: 500 }}>
                  <input
                    type="checkbox"
                    checked={enableWatermark}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setEnableWatermark(val);
                      if (!val && !enablePassword) {
                        setEnablePassword(true);
                      }
                    }}
                    disabled={!!jobId || isFileLoading || activeJob || uncertain}
                    className={styles.checkbox16}
                  />
                  <span>Gunakan Watermark</span>
                </label>
              </div>
            </div>

            {!enableWatermark ? (
              <div
                style={{
                  padding: "12px 16px",
                  background: "var(--color-canvas-white)",
                  border: "1px dashed var(--color-ash)",
                  borderRadius: "var(--radius-cards)",
                  fontSize: "var(--text-body-sm)",
                  color: "var(--color-graphite)",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <Info size={14} aria-hidden="true" className={styles.noShrink} />
                <span>Cap air dinonaktifkan. Berkas akan diproses murni tanpa teks watermark.</span>
              </div>
            ) : (
              <>
                <WatermarkPresets
                  current={{ text: watermarkText, opacity, angle, colorHex }}
                  disabled={!!jobId || isFileLoading || activeJob || uncertain}
                  onApply={(settings) => { setWatermarkText(settings.text); setOpacity(settings.opacity); setAngle(settings.angle); setColorHex(settings.color_hex); }}
                />
                {/* Watermark Text Input */}
                <div>
                  <label htmlFor="watermark-text" className={styles.fieldLabel}>
                    Teks Watermark:
                  </label>
                  <input
                    id="watermark-text"
                    className="input input--compact"
                    value={watermarkText}
                    maxLength={200}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    disabled={!!jobId || isFileLoading || activeJob || uncertain}
                    placeholder="cth: CONFIDENTIAL / RAHASIA"

                  />
                  {/* Presets */}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "8px" }}>
                    {PRESET_TEXTS.map((t) => (
                      <button
                        key={t}
                        aria-pressed={watermarkText === t}
                        type="button"
                        onClick={() => !jobId && !isFileLoading && setWatermarkText(t)}
                        disabled={!!jobId || isFileLoading || activeJob || uncertain}
                        className={styles.presetChip}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Opacity Slider */}
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                    <label htmlFor="watermark-opacity" className={styles.label12}>
                      Transparansi (Opasitas):
                    </label>
                    <span style={{ fontSize: "var(--text-body-sm)", fontWeight: 500, color: "var(--color-electric-blue)" }}>
                      {Math.round(opacity * 100)}%
                    </span>
                  </div>
                  <input
                    id="watermark-opacity"
                    type="range"
                    min={0.1}
                    max={0.8}
                    step={0.05}
                    value={opacity}
                    onChange={(e) => setOpacity(parseFloat(e.target.value))}
                    disabled={!!jobId || isFileLoading || activeJob || uncertain}
                    style={{ width: "100%", accentColor: "var(--color-electric-blue)" }}
                  />
                </div>

                {/* Angle & Color Selection */}
                <div className="watermark-options" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))", gap: "12px" }}>
                  {/* Angle */}
                  <div>
                    <span id="watermark-angle-label" className={styles.fieldLabel}>
                      Sudut Rotasi:
                    </span>
                    <div role="group" aria-labelledby="watermark-angle-label" className={styles.actions6}>
                      {[
                        { label: "45°", val: 45 },
                        { label: "0°", val: 0 },
                        { label: "-45°", val: -45 },
                      ].map((item) => (
                        <button
                          key={item.val}
                          aria-pressed={angle === item.val}
                          type="button"
                          onClick={() => !jobId && !isFileLoading && setAngle(item.val)}
                          disabled={!!jobId || isFileLoading || activeJob || uncertain}
                          style={{
                            flex: 1,
                            padding: "4px 8px",
                            fontSize: "var(--text-body-sm)",
                            fontWeight: 500,
                            borderRadius: "var(--radius-inputs)",
                            background: angle === item.val ? "var(--color-midnight-ink)" : "var(--color-canvas-white)",
                            color: angle === item.val ? "var(--color-canvas-white)" : "var(--color-graphite)",
                            border: "1px solid var(--color-ash)",
                            cursor: (jobId || isFileLoading) ? "default" : "pointer",
                          }}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Color Selection */}
                  <div>
                    <span id="watermark-color-label" className={styles.fieldLabel}>
                      Warna Cap:
                    </span>
                    <div role="group" aria-labelledby="watermark-color-label" style={{ display: "flex", gap: "8px", alignItems: "center", minHeight: "30px", flexWrap: "wrap" }}>
                      {COLOR_OPTIONS.map((c) => (
                        <button
                          key={c.hex}
                          aria-label={`Warna cap ${c.label}`}
                          aria-pressed={colorHex === c.hex}
                          type="button"
                          onClick={() => !jobId && !isFileLoading && setColorHex(c.hex)}
                          disabled={!!jobId || isFileLoading || activeJob || uncertain}
                          title={c.label}
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: "50%",
                            background: c.hex,
                            border: colorHex === c.hex ? "2px solid var(--color-midnight-ink)" : "1px solid color-mix(in srgb, var(--color-primary-action-fill) 15%, transparent)",
                            transform: colorHex === c.hex ? "scale(1.15)" : "scale(1)",
                            cursor: (jobId || isFileLoading) ? "default" : "pointer",
                            transition: "var(--transition-fast)",
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Step 3: Password Security */}
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "16px", opacity: isFileLoading ? 0.6 : 1 }}>
            <div className={styles.rowBetween}>
              <div className={styles.row8}>
                <Lock size={16} className={styles.textSuccess} />
                <h3 className={styles.title15}>
                  3. Proteksi Kata Sandi (Opsional)
                </h3>
              </div>
              <input
                type="checkbox"
                aria-label="Proteksi kata sandi (opsional)"
                checked={enablePassword}
                onChange={(e) => setEnablePassword(e.target.checked)}
                disabled={!!jobId || isFileLoading || activeJob || uncertain}
                className={styles.checkbox16}
              />
            </div>

            {enablePassword && (
              <ToolStack className="animate-fade-in" gap={6}>
                <label htmlFor="watermark-password" className={styles.label12}>
                  Kata Sandi Pembuka PDF:
                </label>
                <div style={{ position: "relative" }}>
                  <input
                    id="watermark-password"
                    type={showPassword ? "text" : "password"}
                    className="input input--compact"
                    value={password}
                    maxLength={128}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={!!jobId || isFileLoading || activeJob || uncertain}
                    placeholder="Masukkan password kuat..."
                    style={{ paddingRight: "56px" }}
                  />
                  <button
                    type="button"
                    className="watermark-password-toggle"
                    aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                    aria-pressed={showPassword}
                    disabled={!!jobId || isFileLoading || activeJob || uncertain}
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: "absolute",
                      right: "8px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "var(--color-graphite)",
                      padding: "4px",
                    }}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                <span className={styles.captionMuted}>
                  Dokumen akan dienkripsi dengan standar AES-128 bit.
                </span>
              </ToolStack>
            )}
          </div>

          {submitError && (
            <div className="alert alert-error animate-fade-in">
              <AlertCircle size={15} className={styles.noShrink} />
              <span>{submitError}</span>
            </div>
          )}

          {/* Action Button */}
          {!jobId && (
            <button
              className={["btn btn-primary btn-lg", styles.fullWidth].join(" ")}
              onClick={handleProcess}
              disabled={isSubmitting || (!file && !sourceReady) || isFileLoading || activeJob || uncertain}
            >
              {isFileLoading ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Menyiapkan Berkas...
                </>
              ) : isSubmitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Memproses Dokumen...
                </>
              ) : !enableWatermark && enablePassword ? (
                <>
                  <Lock size={16} /> Kunci PDF dengan Kata Sandi
                </>
              ) : enableWatermark && enablePassword ? (
                <>
                  <ShieldCheck size={16} /> Terapkan Watermark & Kata Sandi
                </>
              ) : (
                <>
                  <ShieldCheck size={16} /> Terapkan Watermark
                </>
              )}
            </button>
          )}
        </ToolStack>

        {/* Right Column: Interactive Real-time Watermark Preview */}
        <ToolStack gap={20}>
          {isDone && documentId ? (
            <div className="result-panel animate-fade-in">
              <ToolResultHeader title="Dokumen Berhasil Diamankan!" description={<>{enablePassword && !enableWatermark
                ? "Enkripsi kata sandi (tanpa watermark) telah berhasil diterapkan."
                : enablePassword && enableWatermark
                  ? "Watermark dan enkripsi kata sandi telah diterapkan."
                  : "Cap air visual telah disematkan ke seluruh halaman dokumen."}</>} />

              <div className={styles.resultActions}>
                <DownloadLink href={getDownloadUrl(documentId)} download className={["btn btn-primary btn-lg", styles.grow].join(" ")}><Download size={16} /> Unduh Berkas Terproteksi</DownloadLink>
                <button className={["btn btn-secondary btn-lg", styles.grow].join(" ")} onClick={handleReset}>
                  <RotateCcw size={15} /> Proses Dokumen Lain
                </button>
              </div>
            </div>
          ) : (
            /* Live Interactive Canvas Mock Preview */
            <ToolStack className="card" gap={14}>
              <div className={styles.rowBetween}>
                <div className={styles.row8}>
                  <Eye size={16} className={styles.textBlue} />
                  <h3 className={styles.title15}>
                    Pratinjau Langsung (Live Visual Preview)
                  </h3>
                </div>
                {enablePassword && (
                  <span className="badge badge-done" style={{ fontSize: "var(--text-caption)", gap: "4px" }}>
                    <Lock size={11} /> Terkunci Password
                  </span>
                )}
              </div>

              {/* Realistic Document Canvas */}
              <div
                className={styles.watermarkCanvas}
                style={{
                  position: "relative",
                  width: "100%",
                  background: "var(--color-canvas-white)",
                  border: "1px solid var(--color-ash)",
                  borderRadius: "var(--radius-cards)",
                  boxShadow: "none",
                  display: "flex",
                  flexDirection: "column",
                  padding: "24px 28px",
                  overflow: "hidden",
                  userSelect: "none",
                }}
              >
                {/* Simulated Document Lines */}
                <div style={{ width: "40%", height: "10px", background: "var(--color-smoke)", borderRadius: "var(--radius-cardssmall)", marginBottom: "16px" }} />
                <div style={{ width: "100%", height: "6px", background: "var(--color-paper-mist)", borderRadius: "var(--radius-inputs)", marginBottom: "8px" }} />
                <div style={{ width: "92%", height: "6px", background: "var(--color-paper-mist)", borderRadius: "var(--radius-inputs)", marginBottom: "8px" }} />
                <div style={{ width: "96%", height: "6px", background: "var(--color-paper-mist)", borderRadius: "var(--radius-inputs)", marginBottom: "8px" }} />
                <div style={{ width: "75%", height: "6px", background: "var(--color-paper-mist)", borderRadius: "var(--radius-inputs)", marginBottom: "20px" }} />

                <div style={{ width: "100%", height: "60px", background: "var(--color-canvas-white)", border: "1px solid var(--color-smoke)", borderRadius: "var(--radius-cardssmall)", marginBottom: "20px" }} />

                <div style={{ width: "95%", height: "6px", background: "var(--color-paper-mist)", borderRadius: "var(--radius-inputs)", marginBottom: "8px" }} />
                <div style={{ width: "88%", height: "6px", background: "var(--color-paper-mist)", borderRadius: "var(--radius-inputs)", marginBottom: "8px" }} />
                <div style={{ width: "60%", height: "6px", background: "var(--color-paper-mist)", borderRadius: "var(--radius-inputs)" }} />

                {/* Overlaid Dynamic Watermark */}
                {enableWatermark && watermarkText.trim() && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      pointerEvents: "none",
                    }}
                  >
                    <span
                      style={{
                        fontSize: `${Math.max(18, Math.min(36, fontSize * 0.7))}px`,
                        fontWeight: 800,
                        color: colorHex,
                        opacity: opacity,
                        transform: `rotate(${angle}deg)`,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        whiteSpace: "nowrap",
                        transition: "all 0.15s ease",
                      }}
                    >
                      {watermarkText}
                    </span>
                  </div>
                )}
              </div>

              <div className={styles.footerRow}>
                <span className={styles.textMuted}>Hasil sementara tersedia di riwayat</span>
                <Link href="/riwayat-dokumen" className={styles.linkAccent}>
                  Lihat Riwayat Dokumen →
                </Link>
              </div>
            </ToolStack>
          )}
        </ToolStack>
      </div>
      {/* Processing Modal Overlay */}
      <ProcessingModal
        isOpen={isSubmitting || isPolling || Boolean((pollError || submitError) && jobId && !isDone)}
        title="Sedang Memproses Watermark"
        subtitle="Mohon tunggu sebentar, sistem sedang menyatukan cap air dan memproteksi dokumen Anda."
        filename={sourceName ?? file?.name}
        targetFormat={(sourceName ?? file?.name)?.split(".").pop()?.toUpperCase() || "PDF"}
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
        feature="watermark"
      />
    </ToolPage>
  );
}
