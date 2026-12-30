"use client";

import { useEffect, useRef, useState } from "react";
import FileSheet from "@/components/ui/FileSheet";
import { showFailure } from "@/components/Result";
import { formatBytes } from "@/lib/format";
import { fileThumbnail, readFilePages, type FileThumbnail } from "@/lib/file-pages";
import Viewer from "./Viewer";

/** File row with its first page. The page opens the whole document; nothing is uploaded for this. */
export default function FileThumb({ file }: { file: File }) {
  const [thumb, setThumb] = useState<{ file: File; data: FileThumbnail | null } | null>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [opening, setOpening] = useState(false);
  const reading = useRef(0);
  useEffect(() => {
    let active = true;
    void fileThumbnail(file).then((data) => { if (active) setThumb({ file, data }); });
    return () => { active = false; reading.current += 1; };
  }, [file]);
  const data = thumb?.file === file ? thumb.data : null;

  function open() {
    const run = ++reading.current;
    setOpening(true); setPages([]);
    void readFilePages(file, (src) => { setOpening(false); setPages((current) => [...current, src]); }, () => reading.current !== run)
      .catch(() => { if (reading.current === run) { setOpening(false); showFailure("Halaman berkas ini belum bisa ditampilkan. Berkasnya tetap bisa diproses.", "Isi berkas belum bisa dibuka"); } });
  }
  function close() { reading.current += 1; setPages([]); }

  return <div className="file">
    {data ? <button type="button" className="file-thumb" aria-label={`Lihat isi ${file.name}`} aria-busy={opening} disabled={opening} onClick={open}>
      {/* eslint-disable-next-line @next/next/no-img-element -- data URL made on this device */}
      <img src={data.src} alt="" />{opening && <span className="spinner" aria-hidden="true" />}
    </button> : <span className="file-thumb file-thumb--type"><FileSheet name={file.name} width={44} /></span>}
    <div className="file__text"><strong title={file.name}>{file.name}</strong><small>{data && data.pages > 1 ? `${data.pages} halaman, ` : ""}{formatBytes(file.size)}</small></div>
    <Viewer open={pages.length > 0} onClose={close} name={file.name} images={pages} />
  </div>;
}
