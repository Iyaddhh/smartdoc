"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckCircle2, Download, Maximize2 } from "lucide-react";
import DownloadLink from "@/components/DownloadLink";
import AccountInvite from "@/components/home/AccountInvite";
import FileSheet from "@/components/ui/FileSheet";
import ResultDialog from "@/components/ui/ResultDialog";
import ToolArt from "@/components/ui/ToolArt";
import { getDownloadUrl, getPreviewUrl } from "@/lib/api/documents";
import { fetchFile } from "@/lib/api/files";
import { dateTime, formatBytes } from "@/lib/format";
import { chainHref, chainTargetsFor } from "@/lib/result-chain";
import type { ToolId } from "@/lib/tools";
import type { ToolResult } from "@/hooks/useToolRun";
import { usePreview } from "@/hooks/usePreview";
import FileLine from "./FileLine";
import PageImage from "./PageImage";
import Viewer from "./Viewer";

/** Images come from the browser for guests and from the owner-only preview endpoint for accounts. */
function useResultImages(tool: ToolId, result: ToolResult) {
  const extension = result.format;
  const pdf = extension === "pdf" && !result.passwordProtected;
  const image = ["jpg", "jpeg", "png"].includes(extension);
  const file = useMemo(() => pdf && result.blob ? new File([result.blob], result.name, { type: "application/pdf" }) : null, [pdf, result.blob, result.name]);
  const pages = usePreview(tool, Boolean(result.blob), pdf ? file ?? result.documentId : null);
  const [picture, setPicture] = useState<string | null>(null);
  const remote = image && !result.url ? result.documentId : null;
  useEffect(() => {
    if (!remote) return;
    const controller = new AbortController();
    let url: string | undefined;
    fetchFile(getPreviewUrl(remote), controller.signal).then(({ blob }) => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setPicture(url);
    }).catch(() => {});
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [remote]);
  const single = image ? result.url ?? picture : null;
  return { images: single ? [single] : pages.data?.thumbnails ?? [], total: pages.data?.total ?? 0, loading: pages.loading, error: pages.error, retry: pages.retry };
}

function unavailableText(result: ToolResult, error: string) {
  if (result.passwordProtected) return "Berkas ini dikunci sandi, jadi isinya tidak ditampilkan di sini.";
  if (error) return `${error} Hasilnya tetap bisa diunduh.`;
  const extension = result.format;
  return extension === "zip" ? "Hasilnya beberapa berkas dalam satu ZIP. Unduh, lalu ekstrak." : "Unduh untuk membukanya di aplikasi yang sesuai.";
}

export default function ResultView({ tool, result, againLabel, onAgain }: { tool: ToolId; result: ToolResult; againLabel: string; onAgain: () => void }) {
  const pathname = usePathname();
  const { images, total, loading, error, retry } = useResultImages(tool, result);
  const [announced, setAnnounced] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);
  const chain = result.documentId ? chainTargetsFor(`hasil.${result.format}`, pathname) : [];
  const smaller = result.inputSize > result.size;
  const detail = tool === "compressor" && result.inputSize
    ? smaller ? `${formatBytes(result.size)}, dari ${formatBytes(result.inputSize)}` : `${formatBytes(result.size)}. Berkas ini sudah optimal.`
    : formatBytes(result.size);
  const download = (label: string, className: string) => result.documentId
    ? <DownloadLink className={className} href={getDownloadUrl(result.documentId)} download={result.name}><Download size={20} aria-hidden="true" />{label}</DownloadLink>
    : <a className={className} href={result.url!} download={result.name}><Download size={20} aria-hidden="true" />{label}</a>;
  return <div className="workbench workbench--result">
    {images.length ? <section className="stage" aria-label="Pratinjau hasil">
      <div className="row row--between stage__head"><strong>Pratinjau hasil{total > images.length ? `, ${images.length} halaman pertama` : ""}</strong>
        <button type="button" className="btn btn--light btn--sm" onClick={() => setViewer(0)}><Maximize2 size={17} aria-hidden="true" />Layar penuh</button></div>
      {images.length === 1 ? <button type="button" className="stage__single" aria-label="Buka pratinjau layar penuh" onClick={() => setViewer(0)}><PageImage src={images[0]} label="Hasil" /></button>
        : <div className="pages">{images.map((src, index) => <button type="button" key={index} className="page-tile" onClick={() => setViewer(index)}><PageImage src={src} label={`Halaman ${index + 1}`} /><span className="label">{index + 1}</span></button>)}</div>}
    </section> : <section className="stage stage--center" aria-label="Pratinjau hasil">
      {loading ? <><span className="spinner" aria-hidden="true" /><p role="status">Menyiapkan pratinjau hasil…</p></> : <>
        <FileSheet name={result.format || "pdf"} width={110} /><p>{unavailableText(result, error)}</p>
        {error && <button type="button" className="btn btn--light btn--sm" onClick={retry}>Coba lagi</button>}</>}
    </section>}
    <div className="panel stack">
      <h2 className="result-title" role="status"><CheckCircle2 size={24} aria-hidden="true" />Berkas sudah siap</h2>
      <FileLine name={result.name} type={result.format} detail={detail} width={42} />
      <div className="action-bar">{download("Unduh hasil", "btn btn--lg btn--block")}</div>
      <p className="hint">{result.documentId ? result.expiresAt ? `Bisa diunduh ulang dari riwayat sampai ${dateTime(result.expiresAt)}.` : "Bisa diunduh ulang dari riwayat selama masih berlaku."
        : "Unduh sekarang. Tanpa akun, hasil ini hilang saat halaman ditutup."}</p>
      {chain.length > 0 && <nav className="stack stack--sm" aria-label="Lanjutkan hasil ini"><strong>Lanjutkan hasil ini ke</strong>
        <div className="chips">{chain.map((target) => <Link key={target.tool} className="btn btn--soft btn--sm" href={chainHref(target, result.documentId!)}><ToolArt tool={target.tool} width={30} />{target.label}</Link>)}</div></nav>}
      <button type="button" className="btn btn--soft btn--block" onClick={onAgain}>{againLabel}</button>
    </div>
    {!result.documentId && <div className="workbench__wide"><AccountInvite /></div>}
    <ResultDialog open={!announced} kind="done" title="Berhasil diproses" onClose={() => setAnnounced(true)} actions={<>
      <button type="button" className="btn btn--soft" onClick={() => setAnnounced(true)}>Lihat hasil</button>{download("Unduh hasil", "btn")}
    </>}><p><strong>{result.name}</strong></p><p>{detail}</p></ResultDialog>
    <Viewer open={viewer !== null} onClose={() => setViewer(null)} name={result.name} images={images} start={viewer ?? 0} actions={download("Unduh", "btn btn--soft btn--sm")} />
  </div>;
}
