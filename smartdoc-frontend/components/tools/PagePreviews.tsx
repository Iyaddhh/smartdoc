"use client";

import { useState, type ReactNode } from "react";
import { Maximize2 } from "lucide-react";
import PageImage from "./PageImage";
import Viewer from "./Viewer";

/** Every page of the chosen document at the width of the stage; a page opens the full-screen viewer. */
export default function PagePreviews({ name, images, total, overlay }: { name: string; images: string[]; total: number; overlay?: ReactNode }) {
  const [viewer, setViewer] = useState<number | null>(null);
  return <>
    <div className="row row--between stage__head">
      <strong>{total > images.length ? `${images.length} dari ${total} halaman` : total > 1 ? `${total} halaman` : "Pratinjau"}</strong>
      <button type="button" className="btn btn--light btn--sm" onClick={() => setViewer(0)}><Maximize2 size={17} aria-hidden="true" />Layar penuh</button>
    </div>
    <div className="stage__scroll" role="region" aria-label="Halaman dokumen" tabIndex={0}>
      {images.map((src, index) => <button type="button" key={index} aria-label={`Buka halaman ${index + 1} layar penuh`} onClick={() => setViewer(index)}>
        <PageImage src={src} label={`Halaman ${index + 1}`}>{overlay}</PageImage>
      </button>)}
    </div>
    <Viewer open={viewer !== null} onClose={() => setViewer(null)} name={name} images={images} start={viewer ?? 0} />
  </>;
}
