"use client";

import { useMemo, useState } from "react";
import { RotateCw } from "lucide-react";
import SortableList from "@/components/ui/SortableList";
import { pdfSource, processPdfPages } from "@/lib/api/pdf-pages";
import type { PdfPageTool } from "@/lib/tools";
import { usePreview } from "@/hooks/usePreview";
import { useSourceResult } from "@/hooks/useSourceResult";
import { useToolRun } from "@/hooks/useToolRun";
import Dropzone from "./Dropzone";
import PageImage from "./PageImage";
import PreviewStage from "./PreviewStage";
import SourceCard, { ChosenFile } from "./SourceCard";
import { EmptyTool, WorkForm } from "./ToolLayout";
import ToolScreen from "./ToolScreen";

type Page = { number: number; rotation: number };
const positions = [["top-left", "Kiri atas"], ["top-center", "Tengah atas"], ["top-right", "Kanan atas"], ["bottom-left", "Kiri bawah"], ["bottom-center", "Tengah bawah"], ["bottom-right", "Kanan bawah"]] as const;
type Position = (typeof positions)[number][0];

/** Arrange pages and number pages: both take one PDF and keep every page. */
export default function PagesTool({ tool, guest, initialSourceId = null }: { tool: PdfPageTool; guest: boolean; initialSourceId?: string | null }) {
  const run = useToolRun(tool, guest);
  const arranging = tool === "organizer";
  const [file, setFile] = useState<File | null>(null);
  const [sourceId, setSourceId] = useState(initialSourceId);
  const [source, retrySource] = useSourceResult(sourceId);
  const stored = source.status === "ready" && sourceId ? source.document : null;
  const input = file ?? sourceId;
  const preview = usePreview(tool, guest, input);
  const total = preview.data?.total ?? 0;
  const original = useMemo<Page[]>(() => Array.from({ length: total }, (_, index) => ({ number: index + 1, rotation: 0 })), [total]);
  const [edited, setEdited] = useState<{ from: Page[]; pages: Page[] } | null>(null);
  const pages = edited?.from === original ? edited.pages : original;
  const setPages = (next: Page[]) => setEdited({ from: original, pages: next });
  const [position, setPosition] = useState<Position>("bottom-center");
  const [first, setFirst] = useState("1");
  const firstValid = /^\d+$/.test(first) && Number(first) >= 1 && Number(first) <= 999999;
  const name = file?.name ?? stored?.custom_name ?? stored?.output_file ?? "dokumen.pdf";
  const moved = pages.filter((page, index) => page.number !== index + 1).length;
  const turned = pages.filter((page) => page.rotation).length;

  function clear() { if (run.reset()) { setFile(null); setSourceId(null); setEdited(null); } }
  const rotate = (number?: number) => setPages(pages.map((page) => number === undefined || page.number === number ? { ...page, rotation: (page.rotation + 90) % 360 } : page));
  function fill(body: FormData) {
    if (arranging) { body.set("page_order", JSON.stringify(pages.map((page) => page.number))); body.set("page_rotations", JSON.stringify(pages.map((page) => page.rotation))); }
    else { body.set("number_start", first); body.set("number_position", position); }
    return body;
  }
  const start = () => run.start({
    source: name, inputSize: file?.size ?? stored?.output_size ?? 0,
    guest: () => { const body = new FormData(); body.append("files", file!); return fill(body); },
    account: (upload) => processPdfPages(tool, fill(pdfSource(input!)), upload),
  });

  const stage = <PreviewStage preview={preview} name={name} required>{arranging
    ? <SortableList layout="grid" files={pages} disabled={run.locked} label="Urutan halaman" onReorder={setPages} getKey={(page) => String(page.number)} getLabel={(page) => `halaman ${page.number}`}
      renderItem={(page) => <><PageImage src={preview.data?.thumbnails[page.number - 1]} label={`Halaman ${page.number}`} rotation={page.rotation} /><strong className="small">{page.number}</strong></>}
      renderActions={(page) => <button type="button" className="icon-btn icon-btn--light" disabled={run.locked} aria-label={`Putar halaman ${page.number}`} onClick={() => rotate(page.number)}><RotateCw size={19} aria-hidden="true" /></button>} />
    : <div className="pages">{original.map((page) => <div key={page.number} className="page-tile"><PageImage src={preview.data?.thumbnails[page.number - 1]} label={`Halaman ${page.number}`}>{firstValid && <span className="page-mark" data-position={position}>{Number(first) + page.number - 1}</span>}</PageImage></div>)}</div>}
  </PreviewStage>;

  return <ToolScreen tool={tool} run={run} fileName={name} processingTitle={arranging ? "Menyusun halaman" : "Memberi nomor halaman"} againLabel={arranging ? "Atur PDF lain" : "Beri nomor PDF lain"} onAgain={clear} onRetry={() => void start()}>
    {!input ? <EmptyTool guest={guest}><Dropzone title="Pilih berkas PDF" accept=".pdf" guest={guest} onFiles={([next]) => { run.reset(); setFile(next); }} /></EmptyTool>
      : <WorkForm label={arranging ? "Atur halaman" : "Nomor halaman"} guest={guest} locked={run.locked} disabled={!total || (sourceId !== null && !file && !stored) || (!arranging && !firstValid)} error={run.error} submitLabel={arranging ? "Simpan susunan baru" : total ? `Beri nomor ${total} halaman` : "Beri nomor"} onSubmit={() => void start()} stage={stage}>
        {file ? <ChosenFile name={file.name} size={file.size} pages={total} onChange={clear} /> : <SourceCard state={source} onRetry={() => { retrySource(); preview.retry(); }} onClear={clear} disabled={run.locked} />}
        {arranging ? <>
          <p role="status">{moved || turned ? <><strong>{[moved && `${moved} halaman berpindah`, turned && `${turned} diputar`].filter(Boolean).join(", ")}.</strong> </> : null}<span className="muted">Tarik halaman untuk memindahkannya. Semua halaman tetap ada.</span></p>
          <button type="button" className="btn btn--soft btn--block" disabled={!total} onClick={() => rotate()}><RotateCw size={18} aria-hidden="true" />Putar semua 90°</button>
          <button type="button" className="btn btn--soft btn--block" disabled={!moved && !turned} onClick={() => setEdited(null)}>Kembalikan semula</button>
        </> : <>
          <fieldset><legend className="legend">Posisi nomor</legend><div className="positions">{positions.map(([value, label]) => <label key={value}><input type="radio" name="number_position" value={value} checked={position === value} onChange={() => setPosition(value)} />{label}</label>)}</div></fieldset>
          <label className="field">Mulai dari nomor<input className="input" type="number" min="1" max="999999" step="1" required value={first} onChange={(event) => setFirst(event.target.value)} aria-invalid={!firstValid} aria-describedby="first-number" />
            <small id="first-number">{firstValid && total ? `Nomor ${Number(first)} sampai ${Number(first) + total - 1}.` : "Isi angka 1 sampai 999999."}</small></label>
          <p className="hint">Nomor bisa menutupi isi yang ada di posisi itu. Periksa hasilnya sebelum dipakai.</p>
        </>}
      </WorkForm>}
  </ToolScreen>;
}
