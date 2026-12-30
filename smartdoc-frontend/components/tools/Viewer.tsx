"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import Modal from "@/components/ui/Modal";

/** Full-screen page viewer for source and result previews. */
export default function Viewer({ open, onClose, name, images, start = 0, actions }: {
  open: boolean; onClose: () => void; name: string; images: string[]; start?: number; actions?: ReactNode;
}) {
  return <Modal open={open} onClose={onClose} aria-label={`Pratinjau ${name}`} className="modal--viewer">
    {open && <ViewerContent onClose={onClose} name={name} images={images} start={start} actions={actions} />}
  </Modal>;
}

function ViewerContent({ onClose, name, images, start, actions }: { onClose: () => void; name: string; images: string[]; start: number; actions?: ReactNode }) {
  const [index, setIndex] = useState(Math.min(start, images.length - 1));
  const [zoom, setZoom] = useState(100);
  const [wide, setWide] = useState(false);
  const go = (step: number) => setIndex((value) => Math.max(0, Math.min(images.length - 1, value + step)));
  return <div className="viewer" onKeyDown={(event) => { if (event.key === "ArrowLeft") go(-1); if (event.key === "ArrowRight") go(1); }}>
    <div className="viewer__bar">
      <strong>{name}</strong>
      {images.length > 1 && <div className="viewer__pages">
        <button type="button" className="icon-btn" aria-label="Halaman sebelumnya" disabled={index === 0} onClick={() => go(-1)}><ChevronLeft size={22} aria-hidden="true" /></button>
        <span className="small" role="status">Halaman {index + 1} dari {images.length}</span>
        <button type="button" className="icon-btn" aria-label="Halaman berikutnya" disabled={index === images.length - 1} onClick={() => go(1)}><ChevronRight size={22} aria-hidden="true" /></button>
      </div>}
      <button type="button" className="icon-btn" aria-label="Perkecil" disabled={zoom <= 50} onClick={() => setZoom((value) => value - 25)}><ZoomOut size={20} aria-hidden="true" /></button>
      <span className="small num">{zoom}%</span>
      <button type="button" className="icon-btn" aria-label="Perbesar" disabled={zoom >= 250} onClick={() => setZoom((value) => value + 25)}><ZoomIn size={20} aria-hidden="true" /></button>
      {actions}
      <button type="button" className="icon-btn" aria-label="Tutup pratinjau" data-modal-autofocus onClick={onClose}><X size={20} aria-hidden="true" /></button>
    </div>
    <div className="viewer__stage">
      {/* eslint-disable-next-line @next/next/no-img-element -- data and blob URLs */}
      <img src={images[index]} alt={`Halaman ${index + 1}`} onLoad={(event) => setWide(event.currentTarget.naturalWidth > event.currentTarget.naturalHeight)}
        style={{ width: `min(${zoom}%, ${zoom * (wide ? 14 : 8.6)}px)` }} />
    </div>
  </div>;
}
