"use client";

import { useState } from "react";
import Segmented from "@/components/ui/Segmented";
import { compressFile } from "@/lib/api/compressor";
import { fileExtension } from "@/components/ui/FileSheet";
import { usePreview } from "@/hooks/usePreview";
import { useSourceResult } from "@/hooks/useSourceResult";
import { useToolRun } from "@/hooks/useToolRun";
import BatchCompress from "./BatchCompress";
import Dropzone from "./Dropzone";
import PageImage from "./PageImage";
import PreviewStage from "./PreviewStage";
import SourceCard, { ChosenFile } from "./SourceCard";
import { EmptyTool, WorkForm } from "./ToolLayout";
import ToolScreen from "./ToolScreen";

const COMPRESS_ACCEPT = ".pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png";
const modes = [["single", "Satu berkas"], ["batch", "Banyak berkas"]] as const;

export default function CompressTool({ guest, initialSourceId = null }: { guest: boolean; initialSourceId?: string | null }) {
  const run = useToolRun("compressor", guest);
  const [mode, setMode] = useState<"single" | "batch">("single");
  const [batchBusy, setBatchBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [sourceId, setSourceId] = useState(initialSourceId);
  const [source, retrySource] = useSourceResult(sourceId);
  const stored = source.status === "ready" && sourceId ? source.document : null;
  const storedName = stored?.custom_name || stored?.output_file || "";
  const preview = usePreview("compressor", guest, file ?? (stored && fileExtension(storedName) === "pdf" ? sourceId : null));
  const name = file?.name ?? storedName;

  function clear() { if (run.reset()) { setFile(null); setSourceId(null); } }
  const start = () => run.start({
    source: name, inputSize: file?.size ?? stored?.output_size ?? 0,
    guest: () => { const body = new FormData(); body.append("files", file!); return body; },
    account: (upload) => compressFile(file, sourceId, upload),
  });
  const switcher = !guest && !sourceId && <Segmented label="Jumlah berkas" value={mode} options={modes} disabled={run.locked || batchBusy} onChange={setMode} />;

  return <ToolScreen tool="compressor" run={run} fileName={name} processingTitle="Memperkecil berkas" againLabel="Kompres berkas lain" onAgain={clear} onRetry={() => void start()}>
    {switcher && (mode === "batch" || !file) && <div className="tool-switch">{switcher}</div>}
    {mode === "batch" && !guest && !sourceId ? <BatchCompress onBusyChange={setBatchBusy} />
      : !file && !sourceId ? <EmptyTool guest={guest}><Dropzone title="Pilih berkas" accept={COMPRESS_ACCEPT} guest={guest} allowLargePptx onFiles={([next]) => { run.reset(); setFile(next); }} /></EmptyTool>
        : <WorkForm label="Kompresi" guest={guest} locked={run.locked} disabled={!file && !stored} error={run.error} submitLabel="Kompres berkas" onSubmit={() => void start()}
          stage={<PreviewStage preview={preview} name={name || "pdf"}><div className="stage__single"><PageImage src={preview.data?.thumbnails[0]} label="Halaman 1" /></div></PreviewStage>}>
          {file ? <ChosenFile name={file.name} size={file.size} pages={preview.data?.total} onChange={clear} /> : <SourceCard state={source} onRetry={retrySource} onClear={clear} disabled={run.locked} />}
          <p className="muted">Tingkat kompresi dipilih otomatis sesuai jenis berkas. Kalau hasilnya tidak lebih kecil, berkas asli yang dipakai.</p>
        </WorkForm>}
  </ToolScreen>;
}
