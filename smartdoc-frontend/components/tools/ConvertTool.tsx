"use client";

import { useState } from "react";
import { convertFile } from "@/lib/api/converter";
import { getConversionFormats, type ConversionFormat } from "@/lib/conversion-formats";
import { fileSetError, isImageFile, totalSize } from "@/lib/file-validation";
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
const formats: Record<ConversionFormat, { label: string; hint: string }> = {
  pdf: { label: "PDF", hint: "Tampilannya sama di semua perangkat" },
  docx: { label: "Word (.docx)", hint: "Isinya bisa disunting lagi" },
  jpg: { label: "JPG", hint: "Satu gambar tiap halaman" },
  png: { label: "PNG", hint: "Gambar lebih tajam, ukuran lebih besar" },
};
const targets: Record<ConversionFormat, string> = { pdf: "PDF", docx: "Word", jpg: "JPG", png: "PNG" };

export default function ConvertTool({ guest }: { guest: boolean }) {
  const run = useToolRun("converter", guest);
  const [files, setFiles] = useState<File[]>([]);
  const [format, setFormat] = useState<ConversionFormat>("pdf");
  const [name, setName] = useState("");
  const [choiceError, setChoiceError] = useState("");
  const images = files.length > 0 && files.every((file) => isImageFile(file.name));
  const preview = usePreview("converter", guest, images ? null : files[0] ?? null);

  function choose(next: File[]) {
    const available = getConversionFormats(next);
    const problem = next.length && !available.length ? "Beberapa berkas sekaligus hanya bisa untuk gambar. Untuk PDF atau Office, pilih satu berkas." : fileSetError(next, guest);
    setChoiceError(problem);
    if (problem) return;
    run.reset();
    setFiles(next);
    setFormat((current) => available.includes(current) ? current : available[0] ?? "pdf");
  }
  function clear() { if (run.reset()) { setFiles([]); setName(""); setChoiceError(""); } }
  const start = () => run.start({
    source: files.length > 1 ? "Gambar" : files[0].name, inputSize: totalSize(files), name,
    guest: () => { const body = new FormData(); files.forEach((file) => body.append("files", file)); body.set("output_format", format); return body; },
    account: (upload) => convertFile(files.length === 1 ? files[0] : files, format, name || undefined, upload),
  });

  return <ToolScreen tool="converter" run={run} fileName={files.length > 1 ? `${files.length} gambar` : files[0]?.name ?? ""} processingTitle={`Mengubah ke ${targets[format]}`} againLabel="Ubah berkas lain" onAgain={clear} onRetry={() => void start()}>
    {!files.length ? <EmptyTool guest={guest} error={choiceError}><Dropzone title="Pilih berkas" accept={ACCEPT} guest={guest} multiple onFiles={choose} /></EmptyTool>
      : <WorkForm label="Konversi" guest={guest} locked={run.locked} disabled={false} error={choiceError || run.error} submitLabel={images ? files.length > 1 ? `Jadikan satu PDF` : "Ubah ke PDF" : `Ubah ke ${targets[format]}`} onSubmit={() => void start()}
        stage={images ? <section className="panel" aria-label="Gambar yang dipilih">
          <h2>{files.length} gambar, sesuai urutan halaman</h2>
          <FileOrder files={files} disabled={run.locked} onChange={(next) => next.length ? choose(next) : clear()} />
          <Dropzone compact title="Tambah gambar" accept=".jpg,.jpeg,.png" guest={guest} multiple disabled={run.locked} onFiles={(added) => choose([...files, ...added])} />
        </section> : <PreviewStage preview={preview} name={files[0].name}><div className="stage__single"><PageImage src={preview.data?.thumbnails[0]} label="Halaman 1" /></div></PreviewStage>}>
        {!images && <ChosenFile name={files[0].name} size={files[0].size} pages={preview.data?.total} onChange={clear} />}
        <Options name="output_format" legend="Ubah menjadi" value={format} onChange={setFormat} options={getConversionFormats(files).map((value) => ({ value, ...formats[value] }))} />
        <label className="field">Nama hasil (opsional)<input className="input" maxLength={150} value={name} placeholder="Sama dengan nama berkas asli" onChange={(event) => setName(event.target.value)} /></label>
      </WorkForm>}
  </ToolScreen>;
}
