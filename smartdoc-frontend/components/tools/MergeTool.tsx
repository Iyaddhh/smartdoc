"use client";

import { useState } from "react";
import Segmented from "@/components/ui/Segmented";
import { mergeDocuments } from "@/lib/api/merger";
import { fileSetError, totalSize } from "@/lib/file-validation";
import { usePreview } from "@/hooks/usePreview";
import { useToolRun } from "@/hooks/useToolRun";
import Dropzone from "./Dropzone";
import FileOrder from "./FileOrder";
import PageImage from "./PageImage";
import PreviewStage from "./PreviewStage";
import { ChosenFile } from "./SourceCard";
import { EmptyTool, Options, WorkForm } from "./ToolLayout";
import ToolScreen from "./ToolScreen";

const ACCEPT = ".pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png";
type Mode = "combine" | "insert";
type Position = "start" | "custom" | "end";
const modes = [["combine", "Urutkan berkas"], ["insert", "Sisipkan"]] as const;

export default function MergeTool({ guest }: { guest: boolean }) {
  const run = useToolRun("merger", guest);
  const [mode, setMode] = useState<Mode>("combine");
  const [files, setFiles] = useState<File[]>([]);
  const [main, setMain] = useState<File | null>(null);
  const [extra, setExtra] = useState<File | null>(null);
  const [position, setPosition] = useState<Position>("end");
  const [after, setAfter] = useState("1");
  const [name, setName] = useState("");
  const [choiceError, setChoiceError] = useState("");
  const inserting = mode === "insert";
  const mainPreview = usePreview("merger", guest, inserting ? main : null);
  const extraPreview = usePreview("merger", guest, inserting && main ? extra : null);
  const total = mainPreview.data?.total;
  const input = inserting ? [main, extra].filter((file): file is File => Boolean(file)) : files;
  const afterValid = /^\d+$/.test(after) && Number(after) >= 1 && (!total || Number(after) <= total);

  function accept(next: File[], apply: () => void) {
    const problem = fileSetError(next, guest);
    setChoiceError(problem);
    if (problem) return;
    run.reset(); apply();
  }
  function clear() { if (run.reset()) { setFiles([]); setMain(null); setExtra(null); setName(""); setChoiceError(""); } }
  const start = () => run.start({
    source: inserting ? main!.name : "Dokumen gabungan", inputSize: totalSize(input), name,
    guest: () => {
      const body = new FormData();
      input.forEach((file) => body.append("files", file));
      body.set("merge_mode", mode);
      if (inserting) { body.set("insert_position", position); if (position === "custom") body.set("after_page", after); }
      return body;
    },
    account: (upload) => mergeDocuments({ files: input, mergeMode: inserting ? "insert" : "sequence", insertPosition: inserting ? position : undefined, afterPage: inserting && position === "custom" ? Number(after) : undefined, customTitle: name.trim() || undefined }, upload),
  });

  const switcher = <Segmented label="Cara menggabung" value={mode} options={modes} disabled={run.locked} onChange={(next) => { setMode(next); setChoiceError(""); }} />;
  const nameField = <label className="field">Nama hasil (opsional)<input className="input" maxLength={150} value={name} placeholder="Dokumen gabungan" onChange={(event) => setName(event.target.value)} /></label>;
  const extraFrame = extraPreview.data ? extraPreview.data.thumbnails : [];
  const mainFrame = mainPreview.data?.thumbnails ?? [];
  const cut = position === "start" ? 0 : position === "end" ? mainFrame.length : Math.min(Number(after) || 0, mainFrame.length);
  const tile = (src: string, label: string, added: boolean) => <div key={label} className={`page-tile${added ? " is-added" : ""}`}><PageImage src={src} label={label} /><span className="label">{label}</span></div>;
  const original = (offset: number) => (src: string, index: number) => tile(src, String(index + offset + 1), false);

  let form;
  if (!inserting) form = !files.length
    ? <EmptyTool tool="merger" guest={guest} error={choiceError}><Dropzone title="Pilih beberapa berkas" accept={ACCEPT} guest={guest} multiple onFiles={(next) => accept(next, () => setFiles(next))} /></EmptyTool>
    : <WorkForm label="Gabung berkas" guest={guest} locked={run.locked} disabled={files.length < 2} error={choiceError} submitLabel={files.length < 2 ? "Tambah berkas lagi" : `Gabungkan ${files.length} berkas`} onSubmit={() => void start()}
      stage={<section className="panel" aria-label="Berkas yang digabung"><h2>{files.length} berkas</h2>
        <FileOrder files={files} disabled={run.locked} onChange={(next) => { run.reset(); setFiles(next); }} />
        <Dropzone compact title="Tambah berkas" accept={ACCEPT} guest={guest} multiple disabled={run.locked} onFiles={(added) => { const next = [...files, ...added]; accept(next, () => setFiles(next)); }} /></section>}>
      <p className="muted">Semua berkas menjadi satu PDF, sesuai urutan di daftar.</p>{nameField}
    </WorkForm>;
  else form = !main
    ? <EmptyTool tool="merger" guest={guest} error={choiceError}><Dropzone title="Pilih dokumen utama" accept={ACCEPT} guest={guest} onFiles={([next]) => accept([next, ...(extra ? [extra] : [])], () => setMain(next))} /></EmptyTool>
    : <WorkForm label="Sisipkan dokumen" guest={guest} locked={run.locked} disabled={!extra || (position === "custom" && !afterValid)} error={choiceError} submitLabel="Sisipkan dokumen" onSubmit={() => void start()}
      stage={<PreviewStage preview={mainPreview} name={main.name}>
        <div className="stage__head"><strong>Susunan hasilnya</strong></div>
        <div className="pages">{mainFrame.slice(0, cut).map(original(0))}{extraFrame.map((src, index) => tile(src, `Sisipan ${index + 1}`, true))}{mainFrame.slice(cut).map(original(cut))}</div>
        <p className="hint" role="status">{!extra ? "Pilih dokumen yang mau disisipkan." : extraPreview.loading ? "Menyiapkan pratinjau sisipan…" : extraPreview.error ? "Pratinjau sisipan belum tersedia, tetapi dokumennya tetap bisa disisipkan." : "Halaman bergaris biru berasal dari dokumen yang disisipkan."}</p>
      </PreviewStage>}>
      <div className="stack stack--sm"><span className="hint">Dokumen utama</span><ChosenFile name={main.name} size={main.size} pages={total} onChange={() => { run.reset(); setMain(null); }} /></div>
      <div className="stack stack--sm"><span className="hint">Yang disisipkan</span>
        {extra ? <ChosenFile name={extra.name} size={extra.size} pages={extraPreview.data?.total} onChange={() => { run.reset(); setExtra(null); }} />
          : <Dropzone compact title="Pilih dokumen sisipan" accept={ACCEPT} guest={guest} disabled={run.locked} onFiles={([next]) => accept([main, next], () => setExtra(next))} />}</div>
      <Options name="insert_position" legend="Letakkan" value={position} onChange={setPosition} options={[{ value: "start", label: "Di awal" }, { value: "custom", label: "Setelah halaman tertentu" }, { value: "end", label: "Di akhir" }]} />
      {position === "custom" && <label className="field">Setelah halaman<input className="input" type="number" min="1" max={total} value={after} onChange={(event) => setAfter(event.target.value)} aria-invalid={!afterValid} />{!afterValid && <small>Isi angka 1 sampai {total ?? "jumlah halaman dokumen utama"}.</small>}</label>}
      {nameField}
    </WorkForm>;

  return <ToolScreen tool="merger" run={run} fileName={inserting ? main?.name ?? "" : `${files.length} berkas`} processingTitle="Menggabungkan berkas" againLabel="Gabung berkas lain" onAgain={clear} onRetry={() => void start()}>
    <div className="tool-switch">{switcher}</div>{form}
  </ToolScreen>;
}
