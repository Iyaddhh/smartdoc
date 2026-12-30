"use client";

import { useState } from "react";
import { fileExtension } from "@/components/ui/FileSheet";
import { ErrorText } from "@/components/ui/Notice";
import Segmented from "@/components/ui/Segmented";
import TextField from "@/components/ui/TextField";
import { watermarkDocument } from "@/lib/api/watermark";
import { usePreview } from "@/hooks/usePreview";
import { useSourceResult } from "@/hooks/useSourceResult";
import { useToolRun } from "@/hooks/useToolRun";
import Dropzone from "./Dropzone";
import PageImage from "./PageImage";
import PreviewStage from "./PreviewStage";
import SourceCard, { ChosenFile } from "./SourceCard";
import { EmptyTool, WorkForm } from "./ToolLayout";
import ToolScreen from "./ToolScreen";
import WatermarkPresets from "./WatermarkPresets";

const FONT_SIZE = 44;
const samples = ["RAHASIA", "DRAFT", "SALINAN RESMI", "CONFIDENTIAL"];
const colors = [["#64748b", "Abu-abu"], ["#ef4444", "Merah"], ["#0284c7", "Biru"], ["#059669", "Hijau"]] as const;
const angles = [["45", "Naik"], ["0", "Mendatar"], ["-45", "Turun"]] as const;

export default function WatermarkTool({ guest, initialSourceId = null }: { guest: boolean; initialSourceId?: string | null }) {
  const run = useToolRun("watermark", guest);
  const [file, setFile] = useState<File | null>(null);
  const [sourceId, setSourceId] = useState(initialSourceId);
  const [source, retrySource] = useSourceResult(sourceId);
  const stored = source.status === "ready" && sourceId ? source.document : null;
  const storedName = stored?.custom_name || stored?.output_file || "";
  const [marking, setMarking] = useState(true);
  const [text, setText] = useState("RAHASIA");
  const [opacity, setOpacity] = useState(0.25);
  const [angle, setAngle] = useState(45);
  const [color, setColor] = useState<string>("#64748b");
  const [locking, setLocking] = useState(false);
  const [password, setPassword] = useState("");
  const preview = usePreview("watermark", guest, file ?? (stored && fileExtension(storedName) === "pdf" ? sourceId : null));
  const name = file?.name ?? storedName;
  const textError = marking && !text.trim() ? "Isi teksnya, atau matikan watermark." : "";
  const nothing = !marking && !locking;

  function clear() { if (run.reset()) { setFile(null); setSourceId(null); setPassword(""); } }
  const secret = locking ? password : "";
  const start = () => run.start({
    source: name, inputSize: file?.size ?? stored?.output_size ?? 0, passwordProtected: Boolean(secret),
    guest: () => {
      const body = new FormData();
      body.append("files", file!);
      if (marking) { body.set("watermark_text", text.trim()); body.set("opacity", String(opacity)); body.set("angle", String(angle)); body.set("color_hex", color); body.set("font_size", String(FONT_SIZE)); }
      if (secret) body.set("password", secret);
      return body;
    },
    account: (upload) => watermarkDocument({ file, sourceResultId: sourceId, watermarkText: marking ? text.trim() : undefined, opacity, angle, fontSize: FONT_SIZE, colorHex: color, password: secret || undefined }, upload),
  });
  // 44pt on a 595pt wide page, scaled with the preview.
  const overlay = marking && text.trim() && <span className="mark-preview" aria-hidden="true"><span style={{ color, opacity, transform: `rotate(${-angle}deg)`, fontSize: `${FONT_SIZE / 5.95}cqw` }}>{text}</span></span>;

  return <ToolScreen tool="watermark" run={run} fileName={name} processingTitle="Menerapkan ke dokumen" againLabel="Proses berkas lain" onAgain={clear} onRetry={() => void start()}>
    {!file && !sourceId ? <EmptyTool guest={guest}><Dropzone title="Pilih berkas PDF atau Word" accept=".pdf,.docx" guest={guest} onFiles={([next]) => { run.reset(); setFile(next); }} /></EmptyTool>
      : <WorkForm label="Watermark dan sandi" guest={guest} locked={run.locked} disabled={(!file && !stored) || nothing || Boolean(textError) || (locking && !password)} error={run.error} submitLabel="Terapkan ke dokumen" onSubmit={() => void start()}
        stage={<PreviewStage preview={preview} name={name || "pdf"}><div className="stage__single stage__single--mark"><PageImage src={preview.data?.thumbnails[0]} label="Halaman 1">{overlay}</PageImage></div>
          {marking && <p className="hint stage__note">Gambaran saja. Ukuran dan letaknya menyesuaikan halaman hasil.</p>}</PreviewStage>}>
        {file ? <ChosenFile name={file.name} size={file.size} pages={preview.data?.total} onChange={clear} /> : <SourceCard state={source} onRetry={retrySource} onClear={clear} disabled={run.locked} />}
        <label className="switch"><span>Watermark teks</span><input type="checkbox" role="switch" checked={marking} onChange={(event) => setMarking(event.target.checked)} /></label>
        {marking && <>
          {!guest && <WatermarkPresets current={{ text, opacity, angle, colorHex: color }} disabled={run.locked}
            onApply={(settings) => { setText(settings.text); setOpacity(settings.opacity); setAngle(settings.angle); setColor(settings.color_hex); }} />}
          <div className="stack stack--sm">
            <label className="field">Teks<input className="input" maxLength={200} value={text} onChange={(event) => setText(event.target.value)} aria-invalid={Boolean(textError)} aria-describedby={textError ? "mark-error" : undefined} /></label>
            <ErrorText id="mark-error">{textError}</ErrorText>
            <div className="chips" role="group" aria-label="Contoh teks">{samples.map((sample) => <button key={sample} type="button" className="chip" aria-pressed={text === sample} onClick={() => setText(sample)}>{sample}</button>)}</div>
          </div>
          <div className="field"><span>Warna</span><div className="swatches" role="group" aria-label="Warna watermark">{colors.map(([hex, label]) => <button key={hex} type="button" className="swatch" style={{ background: hex }} aria-label={label} aria-pressed={color === hex} onClick={() => setColor(hex)} />)}
            <label className="swatch swatch--custom" style={colors.some(([hex]) => hex === color) ? undefined : { background: color }}><span className="sr-only">Warna lain</span><input type="color" value={color} onChange={(event) => setColor(event.target.value)} /></label></div></div>
          <label className="range"><span>Kepekatan<output>{Math.round(opacity * 100)}%</output></span><input type="range" min="0.1" max="0.8" step="0.05" value={opacity} style={{ "--fill": `${(opacity - .1) / .7 * 100}%` } as React.CSSProperties} onChange={(event) => setOpacity(Number(event.target.value))} /></label>
          <div className="field"><span>Arah</span><Segmented label="Arah watermark" value={String(angle) as "45" | "0" | "-45"} options={angles} onChange={(value) => setAngle(Number(value))} disabled={run.locked} /></div>
        </>}
        <hr className="divider" />
        <label className="switch"><span>Kunci dengan sandi<small>Pembaca harus mengetik sandi untuk membuka</small></span><input type="checkbox" role="switch" checked={locking} onChange={(event) => setLocking(event.target.checked)} /></label>
        {locking && <label className="field">Sandi PDF<TextField type="password" maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /><small>Simpan sandi ini. SmartDoc tidak bisa memulihkannya.</small></label>}
        {nothing && <p className="hint" role="status">Nyalakan watermark, sandi, atau keduanya.</p>}
      </WorkForm>}
  </ToolScreen>;
}
