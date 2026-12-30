"use client";

import { useId } from "react";
import Modal from "@/components/ui/Modal";
import Notice from "@/components/ui/Notice";
import { MAX_MULTI_IMAGES, uploadLimits } from "@/lib/file-validation";
import { toolGuides } from "@/lib/tool-guides";
import { findTool, type ToolId } from "@/lib/tools";

export default function GuideDialog({ tool, guest, open, onClose }: { tool: ToolId; guest: boolean; open: boolean; onClose: () => void }) {
  const id = useId();
  const limits = uploadLimits(guest);
  const guide = toolGuides[tool];
  const pdfOnly = tool === "organizer" || tool === "page_numbers";
  const size = [`${pdfOnly ? "PDF" : "Dokumen"} sampai ${limits.doc} MB`];
  if (!pdfOnly && tool !== "splitter" && tool !== "watermark") size.push(`gambar ${limits.image} MB`);
  if (tool === "compressor") size.push(`PowerPoint ${limits.pptx} MB`);
  return <Modal open={open} onClose={onClose} aria-labelledby={id}>
    <div className="dialog dialog--wide">
      <h2 id={id}>Panduan {findTool(tool).name}</h2>
      <ol className="steps">{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      <ul className="notes">{guide.notes.map((note) => <li key={note}>{note}</li>)}</ul>
      <Notice title="Batas ukuran">{size.join(", ")}.{(tool === "converter" || tool === "merger") && ` Total satu proses ${limits.total} MB, paling banyak ${MAX_MULTI_IMAGES} berkas.`}{guest && " Dengan akun, batasnya lebih besar."}</Notice>
      <div className="dialog__actions"><button type="button" className="btn" data-modal-autofocus onClick={onClose}>Mengerti</button></div>
    </div>
  </Modal>;
}
