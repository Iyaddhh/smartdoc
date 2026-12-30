"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { CircleHelp } from "lucide-react";
import PublicShell from "@/components/layout/PublicShell";
import PageBody from "@/components/ui/PageBody";
import PageHeading from "@/components/ui/PageHeading";
import ResultDialog from "@/components/ui/ResultDialog";
import StatePanel from "@/components/ui/StatePanel";
import type { ToolRun } from "@/hooks/useToolRun";
import { findTool, type ToolId } from "@/lib/tools";
import GuideDialog from "./GuideDialog";
import ProcessingView from "./ProcessingView";
import ResultView from "./ResultView";

/** Every tool uses this frame, so guests and accounts see the same steps and the same states. */
export default function ToolScreen({ tool, run, fileName, processingTitle, againLabel, onAgain, onRetry, children }: {
  tool: ToolId; run: ToolRun; fileName: string; processingTitle: string; againLabel: string;
  onAgain: () => void; onRetry: () => void; children: ReactNode;
}) {
  const [guide, setGuide] = useState(false);
  const { name } = findTool(tool);
  const view = run.running ? "running" : run.result ? "result" : run.lost || run.uncertain ? "problem" : "form";
  // Each step replaces the previous one, so start reading it from the top.
  useEffect(() => { if (view !== "form") window.scrollTo({ top: 0 }); }, [view]);
  let body = children;
  if (run.running) body = <ProcessingView title={processingTitle} name={fileName} upload={run.upload} progress={run.progress} message={run.message} elapsed={run.elapsed} guest={run.guest} onCancel={run.cancelUpload} />;
  else if (run.result) body = <ResultView tool={tool} result={run.result} againLabel={againLabel} onAgain={onAgain} />;
  else if (run.lost || run.uncertain) body = <StatePanel kind="wait" title="Statusnya belum pasti" role="alert" actions={<>
      {run.lost && <button type="button" className="btn" onClick={run.retryStatus}>Periksa status lagi</button>}
      {run.guest ? <button type="button" className="btn btn--soft" onClick={() => run.reset()}>Kembali ke pilihan</button>
        : <Link className={`btn${run.lost ? " btn--soft" : ""}`} href="/riwayat-dokumen">Buka riwayat</Link>}
      {!run.guest && run.uncertain && <button type="button" className="btn btn--soft" onClick={() => run.reset()}>Kembali ke pilihan</button>}
    </>}><p>{run.guest ? "Koneksi terputus setelah berkas terkirim. Prosesnya mungkin masih berjalan, jadi tunggu sebentar sebelum mengulang." : "Prosesnya mungkin masih berjalan. Periksa dulu sebelum mengulang, supaya berkas tidak diproses dua kali."}</p></StatePanel>;

  const content = <>
    <PageHeading title={name} actions={<button type="button" className="link" onClick={() => setGuide(true)}><CircleHelp size={19} aria-hidden="true" />Panduan dan batasan</button>} />
    <PageBody>{body}</PageBody>
    <ResultDialog open={Boolean(run.error) && !run.running && !run.lost && !run.uncertain} kind="failed" title="Berkas belum bisa diproses" onClose={() => run.reset()} actions={<>
      <button type="button" className="btn btn--soft" onClick={() => run.reset()}>Ubah pilihan</button>
      <button type="button" className="btn" data-modal-autofocus onClick={onRetry}>Proses ulang</button>
    </>}><p>{run.error}</p><p className="small">Berkas asli dan pilihan Anda masih ada.</p></ResultDialog>
    <GuideDialog tool={tool} guest={run.guest} open={guide} onClose={() => setGuide(false)} />
  </>;
  return run.guest ? <PublicShell><div className="wrap tool-page">{content}</div></PublicShell> : <div className="tool-page">{content}</div>;
}
