"use client";

import { useState } from "react";
import Segmented from "@/components/ui/Segmented";
import { ErrorText } from "@/components/ui/Notice";
import { splitDocument } from "@/lib/api/splitter";
import { formatPageSelection, validatePageSelection } from "@/lib/page-selection";
import { usePreview } from "@/hooks/usePreview";
import { useToolRun } from "@/hooks/useToolRun";
import Dropzone from "./Dropzone";
import PageImage from "./PageImage";
import PreviewStage from "./PreviewStage";
import { ChosenFile } from "./SourceCard";
import { EmptyTool, Options, WorkForm } from "./ToolLayout";
import ToolScreen from "./ToolScreen";

type Mode = "range" | "chunks" | "all";
const accountModes = { range: "extract_range", chunks: "fixed_interval", all: "all_single" } as const;
const modes = [
  { value: "range", label: "Ambil halaman tertentu", hint: "Ketuk halamannya, atau tulis nomornya" },
  { value: "chunks", label: "Pecah per kelompok", hint: "Misalnya tiap 2 halaman, hasilnya ZIP" },
  { value: "all", label: "Pecah tiap halaman", hint: "Satu berkas per halaman, hasilnya ZIP" },
] as const;

export default function SplitTool({ guest }: { guest: boolean }) {
  const run = useToolRun("splitter", guest);
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<Mode>("range");
  const [range, setRange] = useState("1");
  const [chunk, setChunk] = useState("2");
  const [output, setOutput] = useState<"pdf" | "docx">("pdf");
  const preview = usePreview("splitter", guest, file);
  const total = preview.data?.total;
  const selection = validatePageSelection(range, total);
  const selected = new Set(selection.pages);
  const picking = mode === "range";
  const chunkError = /^\d+$/.test(chunk) && Number(chunk) >= 1 && Number(chunk) <= 50 ? "" : "Isi angka 1 sampai 50.";

  function clear() { if (run.reset()) { setFile(null); setRange("1"); } }
  function toggle(page: number) {
    const next = new Set(selected);
    if (next.has(page)) next.delete(page); else next.add(page);
    setRange(formatPageSelection(next));
  }
  const start = () => run.start({
    source: file!.name, inputSize: file!.size,
    guest: () => {
      const body = new FormData();
      body.append("files", file!); body.set("split_mode", mode); body.set("output_format", picking ? output : "pdf");
      if (picking) body.set("page_range", range.trim());
      if (mode === "chunks") body.set("chunk_size", chunk);
      return body;
    },
    account: (upload) => splitDocument({ file: file!, splitMode: accountModes[mode], rangeExpression: picking ? range.trim() : undefined, chunkSize: mode === "chunks" ? Number(chunk) : undefined, outputFormat: picking ? output : undefined }, upload),
  });
  const submitLabel = picking ? total && !selection.error ? `Ambil ${selected.size} halaman` : "Ambil halaman" : "Pecah dokumen";

  return <ToolScreen tool="splitter" run={run} fileName={file?.name ?? ""} processingTitle="Memisahkan halaman" againLabel="Pisah berkas lain" onAgain={clear} onRetry={() => void start()}>
    {!file ? <EmptyTool guest={guest}><Dropzone title="Pilih berkas PDF atau Word" accept=".pdf,.docx" guest={guest} onFiles={([next]) => { run.reset(); setFile(next); setRange("1"); }} /></EmptyTool>
      : <WorkForm label="Pisah halaman" guest={guest} locked={run.locked} disabled={picking ? Boolean(selection.error) : mode === "chunks" && Boolean(chunkError)} error={run.error} submitLabel={submitLabel} onSubmit={() => void start()}
        stage={<PreviewStage preview={preview} name={file.name}>
          <div className="row row--between stage__head"><strong role="status">{picking ? `${selected.size} dari ${total} halaman dipilih` : `${total} halaman`}</strong>
            {picking && <div className="row"><button type="button" className="btn btn--light btn--sm" disabled={run.locked} onClick={() => setRange(`1-${total}`)}>Pilih semua</button><button type="button" className="btn btn--light btn--sm" disabled={run.locked} onClick={() => setRange("")}>Bersihkan</button></div>}</div>
          <div className="pages">{preview.data?.thumbnails.map((src, index) => picking
            ? <button type="button" key={index} className="page-tile" aria-pressed={selected.has(index + 1)} disabled={run.locked} onClick={() => toggle(index + 1)}><PageImage src={src} label={`Halaman ${index + 1}`} /><span className="label">{index + 1}</span></button>
            : <div key={index} className="page-tile"><PageImage src={src} label={`Halaman ${index + 1}`} /><span className="label">{index + 1}</span></div>)}</div>
          {preview.data && preview.data.total > preview.data.thumbnails.length && <p className="hint">Menampilkan {preview.data.thumbnails.length} halaman pertama. Tulis nomornya untuk memilih halaman lain.</p>}
        </PreviewStage>}>
        <ChosenFile name={file.name} size={file.size} pages={total} onChange={clear} />
        <Options name="split_mode" legend="Cara memisahkan" value={mode} onChange={setMode} options={modes} />
        {picking && <>
          <div className="stack stack--sm"><label className="field">Halaman<input className="input" value={range} placeholder="Contoh: 1-3, 5" onChange={(event) => setRange(event.target.value)} aria-invalid={Boolean(selection.error)} aria-describedby={selection.error ? "range-error" : undefined} /></label>
            <ErrorText id="range-error">{selection.error}</ErrorText></div>
          <div className="field"><span>Hasil sebagai</span><Segmented label="Hasil sebagai" value={output} options={[["pdf", "PDF"], ["docx", "Word"]] as const} onChange={setOutput} disabled={run.locked} /></div>
        </>}
        {mode === "chunks" && <div className="stack stack--sm"><label className="field">Halaman per kelompok<input className="input" type="number" min="1" max="50" value={chunk} onChange={(event) => setChunk(event.target.value)} aria-invalid={Boolean(chunkError)} /></label><ErrorText>{chunkError}</ErrorText></div>}
      </WorkForm>}
  </ToolScreen>;
}
